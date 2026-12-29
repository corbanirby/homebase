// ─── Hunting (stage 15, decided Dec 20–21 with Corban) ───────────────────────────
// Who hunts whom, how a hunter picks its prey, and how a hunt plays out. Used at home while you
// play (home.js, `predation`) and while you're away (time.js, `awayHunts`), so both work the same.
//  - Hunters hunt below half full, and only when there's no easier food around (remains first,
//    then other food they eat).
//  - A hunter can't see levels. It picks the easiest-looking prey by what it can see: smaller than
//    itself, hurt, young or old, asleep, close, alone rather than guarded, and its usual prey.
//  - A hunt is a fight with the real battle rules, so levels decide it. Prey can win; the hunter
//    retreats hurt and never goes after that creature again (it remembers for life).
//  - Herds guard their young: a young Ramtarug, Possumbra or Duskhowl within 4 tiles of a grown
//    one of its kind is guarded; the hunter must beat the strongest grown one first.
//  - Experience (Dec 22, Corban: rarer and riskier than battles in the world, so it pays more), in wins
//    against the other side: a hunter that wins 3; prey that fights it off 3; a guardian that drives it
//    off 2; a hunter that loses 1.
//  - Glimmerwick is toxic: whatever eats one is poisoned (hurt, little food) and never eats one again.
import { sky } from "../world/sky.js";
import { reachOf } from "./critters.js";
import { guardedSleep, isFriend } from "./together.js";
import { SPECIES, lifeStage } from "../creatures/species.jsx";
import { scuffle } from "./scuffle.js";
import { makeBattler, typesOf, typeMultiplier } from "../battle/engine.js";
import { moveById } from "../battle/moves.js";
import { addXp } from "../creatures/leveling.js";
import { levelUpMoves } from "../battle/moves.js";
import { dietOf } from "../creatures/diet.js";

export const HUNT_AT = 0.5;
// Prey by hunter: weight is how much it goes for that species (1 usual prey); "young" only takes
// babies and adolescents; "grown" only adults and elders. `eggs`: also raids eggs left on the ground.
export const PREY = {
  duskhowl:     { prey: { possumbra: 1, scuffinch: 1, flintback: 0.8, ramtarug: "young", clattershell: 0.3 } },
  scuffinch:    { prey: { thrummet: "grown" } },
  possumbra:    { prey: { shoalclaw: 1 }, eggs: true },
  clattershell: { prey: {}, eggs: true },
};
export const GUARDS = new Set(["ramtarug", "possumbra", "duskhowl"]);
const FLYERS = new Set(["scuffinch"]);
// (Dec 26, Corban) Adolescents hunt too, but only small prey (real coyote pups start on mice and bugs)
export const YOUNG_PREY = { duskhowl: ["scuffinch", "flintback"] };
export const isHunter = c => !!PREY[c.species] && !c.isEgg && (!isYoung(c) || (lifeStage(c).id === "adolescent" && !!YOUNG_PREY[c.species]));
const PREY_MEALS = { small: 2, medium: 4, large: 6 };   // meals a kill is worth, by the prey's appetite
const bodySize = c => (SPECIES[c.species]?.sizeMul || 1) * (c.dna?.size || 1) * (lifeStage(c).scale || 1);
const isYoung = c => ["baby", "adolescent"].includes(lifeStage(c).id);
const isOld = c => lifeStage(c).id === "elder";

// Its guardian, if it's young and a grown one of its kind is within 4 tiles (the strongest-looking)
export function guardianOf(prey, creatures) {
  // (Dec 26) a grown friend within 3 tiles steps in, whatever its kind or the prey's age
  { let best = null, bs = 0;
    for (const o of creatures) {
      if (o.id === prey.id || o.isEgg || isYoung(o) || o.diedOf || (o.hp ?? 1) < 0.3 || o.asleep || !isFriend(prey, o)) continue;
      if (Math.hypot(o.col - prey.col, o.row - prey.row) > 3) continue;
      const s = bodySize(o) * (o.hp ?? 1); if (s > bs) { bs = s; best = o; }
    }
    if (best) return best; }
  if (!GUARDS.has(prey.species) || !isYoung(prey)) return null;
  let best = null, bs = 0;
  for (const o of creatures) {
    if (o.id === prey.id || o.species !== prey.species || o.isEgg || isYoung(o) || (o.hp ?? 1) < 0.2 || o.diedOf) continue;
    if (Math.hypot(o.col - prey.col, o.row - prey.row) > 4) continue;
    const s = bodySize(o) * (o.hp ?? 1); if (s > bs) { bs = s; best = o; }
  }
  return best;
}

// How easy prey looks to this hunter (0: not prey at all)
// In the water (Dec 21): safe from land hunters; in the shallows only a Possumbra reaches it (at the edge)
const inWater = (land, o) => land?.cells?.[Math.floor(o.row)]?.[Math.floor(o.col)];
export function easeOf(h, o, creatures, land = null, clock = null) {
  const want = PREY[h.species]?.prey?.[o.species];
  if (!want || o.isEgg || o.diedOf || o.riding != null || o.carriedBy != null) return 0;
  if (o.perch && !FLYERS.has(h.species)) return 0;
  const wc = inWater(land, o); if (wc?.water && !(wc.shallow && h.species === "possumbra")) return 0;                // up a tree: only a bird can get at it
  if ((h.beatenBy || []).includes(o.id) || (h.avoid || []).includes(o.species)) return 0;
  if (want === "young" && !isYoung(o)) return 0;
  if (isYoung(h) && !(YOUNG_PREY[h.species] || []).includes(o.species)) return 0;   // (an adolescent: small prey only)
  if (want === "grown" && isYoung(o)) return 0;
  const ratio = bodySize(o) / Math.max(0.05, bodySize(h));
  if (ratio > 1.15) return 0;                                      // too big to take on
  let e = (typeof want === "number" ? want : 1) * (1.4 - ratio);
  e *= 1 + (1 - (o.hp ?? 1));                                      // hurt
  // (Dec 26, Corban) a baby looks much easier, and more so with no parent (or foster) close by
  if (lifeStage(o).id === "baby") {
    e *= 2.5;
    const near = creatures.some(p => (p.id === o.motherId || p.id === o.fatherId || p.id === o.fosterId) && !p.isEgg && !p.diedOf && Math.hypot(p.col - o.col, p.row - o.row) < 4);
    if (!near) e *= 1.6;
  } else if (isYoung(o)) e *= 1.5; else if (isOld(o)) e *= 1.4;
  if (o.asleep) e *= 1.5 * guardedSleep(o, creatures);
  if (o.state === "eat") e *= 1.2;                              // (Dec 28: head down, eating)          // (Dec 26: a herd's lookout)
  if (clock != null && (o.alertUntil ?? 0) > clock) e *= 0.4;    // (Dec 26: on alert after a Scuffinch's alarm)
  const g = guardianOf(o, creatures); if (g) { if ((h.beatenBy || []).includes(g.id)) return 0; e *= 0.15; }
  e /= 1 + Math.hypot(o.col - h.col, o.row - h.row) / 8;          // close by
  return Math.max(0, e);
}
// (Dec 26, Corban) A hunter only goes after prey it can hurt with a move it knows: a young Duskhowl
// (Bite and Hamstring are Normal) leaves Possumbra alone until it learns Dusk Howl
export function canHurt(h, prey) {
  let moves; try { moves = makeBattler(h).moves || []; } catch { return true; }
  const types = typesOf(prey);
  return moves.some(m => { const mv = typeof m === "string" ? moveById(m) : (m.power != null ? m : moveById(m.id) || m); return mv && (mv.power || 0) > 0 && typeMultiplier(mv.type, types) > 0; });
}
const nightNow = () => { try { return sky("home").day < 0.5; } catch { return false; } };
export function pickPrey(h, creatures, land = null, clock = null) {
  let best = null, be = 0; const hurts = new Map();
  // (Dec 28, Corban) it only knows of prey it can smell or hear: about 12 tiles (a Duskhowl 15 by night)
  const range = h.species === "duskhowl" && h.asleep === false && nightNow() ? 15 : 12;
  for (const o of creatures) { if (o.id === h.id || Math.hypot(o.col - h.col, o.row - h.row) > range) continue; const e = easeOf(h, o, creatures, land, clock); if (e <= be) continue;
    if (!hurts.has(o.species)) hurts.set(o.species, canHurt(h, o)); if (!hurts.get(o.species)) continue;
    be = e; best = o; }
  return best;
}

// (Dec 26, Corban) A raider going for a guarded egg has to get past the guard first: a scuffle until
// one side gives up at half health (nobody dies). Win and it eats the egg; lose and it backs off and never
// tries that guard again. Experience as for fights at home: the winner 2 wins' worth, the loser 1.
export function resolveEggRaid(raider, guard) {
  const r = scuffle(raider, guard, { giveUpAt: 0.5, maxRounds: 30 });
  const learn = (c, xp) => { if (!xp) return {}; const g = addXp(c, Math.max(1, Math.round(xp))), up = levelUpMoves(c, g.level); return { xp: g.xp, level: g.level, moves: up.moves, learned: up.learned }; };
  const won = r.winner === "a";
  const a = { ...raider, stalk: null, hp: Math.max(0.05, Math.min(raider.hp ?? 1, r.aHp)), ...learn(raider, r.aXp * (won ? 2 : 1)), ...(won ? {} : { beatenBy: [...new Set([...(raider.beatenBy || []), guard.id])], huntRest: null }) };
  const b = { ...guard, hp: Math.max(0.05, Math.min(guard.hp ?? 1, r.bHp)), ...learn(guard, r.bXp * (won ? 1 : 2)) };
  return { raider: a, guard: b, won };
}

// The hunt itself. Returns { changes: Map(id -> creature), killed: id|null, text, kind }
export function resolveHunt(h, prey, creatures) {
  const changes = new Map();
  const guard = guardianOf(prey, creatures);
  const foe = guard || prey;
  const r = scuffle(h, foe, { giveUpAt: 0, maxRounds: 40, escape: guard ? null : (A, B, n) => n < 2 && Math.random() < (prey.alert ? 0.5 : B.spd > A.spd ? 0.2 : 0.05) });   // (Dec 26: on alert after a Scuffinch's alarm it slips away half the time)   // (it can only slip away at the start; once caught, it's a fight)
  if (r.winner === "a") {
    const g = addXp(h, r.aXp * 3), up = levelUpMoves(h, g.level);
    let hunter = { ...h, stalk: null, hp: Math.max(0.05, Math.min(h.hp ?? 1, r.aHp)), xp: g.xp, level: g.level, moves: up.moves, learned: up.learned, state: "wander", targetId: null };
    const meals = PREY_MEALS[SPECIES[prey.species]?.appetite] ?? 3;
    hunter.fullness = Math.min(1, (hunter.fullness ?? 0) + meals * 0.5);
    if (guard) changes.set(guard.id, { ...guard, hp: Math.max(0.05, Math.min(guard.hp ?? 1, r.bHp)) });
    changes.set(h.id, hunter);
    changes.set(prey.id, { ...prey, hp: 0, diedOfPoison: true, diedOf: "hunted", killedBy: h.name });
    return { changes, killed: prey.id, kind: "hunted", text: guard ? `${h.name} got past ${guard.name} and caught ${prey.name}` : `${h.name} caught and ate ${prey.name}` };
  }
  // It lost (or the prey slipped away): it retreats hurt, and never goes after that one again
  const remember = [...new Set([...(h.beatenBy || []), foe.id, prey.id])];
  const learn = (c, xp) => { if (!xp) return {}; const g = addXp(c, Math.max(1, Math.round(xp))), up = levelUpMoves(c, g.level); return { xp: g.xp, level: g.level, moves: up.moves, learned: up.learned }; };
  changes.set(h.id, { ...h, stalk: null, huntRest: null, beatenBy: r.escaped ? (h.beatenBy || []) : remember, hp: Math.max(0.05, Math.min(h.hp ?? 1, r.aHp)), ...learn(h, r.escaped ? 0 : r.aXp) });
  changes.set(foe.id, { ...foe, hp: Math.max(0.05, Math.min(foe.hp ?? 1, r.bHp)), ...learn(foe, r.escaped ? 0 : r.bXp * (guard ? 2 : 3)) });
  return { changes, killed: null, kind: "huntFailed",
    text: r.escaped ? `${prey.name} got away from ${h.name}!` : guard ? `${guard.name} drove ${h.name} off from ${prey.name}!` : `${prey.name} fought off ${h.name}!` };
}

// Eating a Glimmerwick (a pupa dug up, say): poisoned, and it learns never to again
export function eatGlimmerwick(eater) {
  return { ...eater, hp: Math.max(0.05, (eater.hp ?? 1) * 0.5), fullness: Math.min(1, (eater.fullness ?? 0) + 0.1), avoid: [...new Set([...(eater.avoid || []), "glimmerwick"])] };
}

// Easy food first: remains, plants it eats, critters nearby
export function hasEasyFood(c, plants, remains, critters) {
  const d = dietOf(c);
  // (Dec 26: only remains close by, about 12 tiles; before, a body anywhere in the homebase stopped every hunt)
  if (d.remains && (remains || []).some(r => (r.energy ?? 1) > 0.2 && Math.hypot(r.col - c.col, r.row - c.row) < 12)) return true;
  if (plants.some(p => !p.dead && !p._remains && !p._critter && p.stage >= 2 && p.energy > 0.2 && (d.graze.includes(p.species) || d.sap.includes(p.species) || d.nectar.includes(p.species)))) return true;
  if (d.critters.length && critters) {
    for (const [key, col] of Object.entries(critters)) {
      let n = 0; const reach = reachOf(c.species); for (const k of d.critters) n += Math.floor((col[k] || 0) * reach(k, key));
      if (n < 3) continue;
      const [x, y] = key.split(",").map(Number);
      if (Math.hypot(x + 0.5 - c.col, y + 0.5 - c.row) < 12) return true;
    }
  }
  return false;
}

// While you're away (time.js): each hour a hungry hunter with no easy food may hunt (about 1 in 2),
// the same choice and the same fight. Returns { creatures, lines }.
export function awayHunts(creatures, plants, remains, critters, sliceMs, land = null) {
  const lines = [];
  let list = creatures;
  const chance = Math.min(1, 0.5 * sliceMs / 3600000);
  for (const h0 of creatures) {
    const h = list.find(c => c.id === h0.id);
    if (!h || !isHunter(h) || h.diedOf || (h.fullness ?? 1) >= HUNT_AT || (h.hp ?? 1) < 0.3 || Math.random() > chance) continue;
    if (hasEasyFood(h, plants, remains, critters)) continue;
    const prey = pickPrey(h, list.filter(c => !c.diedOf), land);
    if (!prey) continue;
    const r = resolveHunt(h, prey, list);
    list = list.map(c => r.changes.get(c.id) || c);
    lines.push(r.text);
  }
  return { creatures: list, lines };
}
