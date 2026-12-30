import { reserveNames } from "../creatures/resident.js";
import { MAX_CATCHUP_MS } from "../config.js";
import { growPlants, eatPlant } from "../plants/plants.js";
import { treeSapPlants, keepTreeSap, loadTreeSap, savedTreeSap } from "../plants/treesap.js";
import { growCritters, eatCritters, countOn, reachOf, PER_CRITTER, DIGGERS, DUG, DUG_MS, digEggs, seedEggs } from "../sim/critters.js";
import { dietOf, SCROUNGE_YIELD, leanDietOf, goesLean, LEAN_CAP, LEAN_MS } from "../creatures/diet.js";
import { acornPlants, keepAcorns, loadAcorns, savedAcorns } from "../plants/acorns.js";
import { sunGain } from "../sim/home.js";
import { homeDayAt } from "../world/sky.js";
import { SPECIES, lifeStage, aStage, isPupa } from "../creatures/species.jsx";
import { pupaCellAt } from "../sim/pupa.js";
import { HOUR, HUNGRY_AT, WEAK_AT, habitatFit, hungerRate } from "../creatures/resident.js";
import { stepBreeding, nestFinder } from "../creatures/breeding.js";
import { stepMortality, applyDeaths, stepRemains } from "../creatures/death.js";
import { awayHunts, PREY, resolveEggRaid } from "../sim/hunting.js";
import { eggGuardOf, adoptOrphans } from "../sim/family.js";
// Egg raiders below 60% full find an egg within about 8 tiles now and then (about once an hour)
function awayEggRaids(creatures, sliceMs) {
  let list = creatures; const lines = [], chance = Math.min(1, sliceMs / 3600000);
  for (const r0 of creatures) {
    const c = list.find(o => o.id === r0.id);
    if (!c || c.isEgg || c.diedOf || !PREY[c.species]?.eggs || (c.fullness ?? 1) >= HUNGRY_AT || (c.hp ?? 1) < 0.3 || Math.random() > chance) continue;
    const egg = list.filter(o => o.isEgg && Math.hypot(o.col - c.col, o.row - c.row) < 8 && !(c.beatenBy || []).includes(eggGuardOf(o, list)?.id ?? -1))
      .sort((a, b) => Math.hypot(a.col - c.col, a.row - c.row) - Math.hypot(b.col - c.col, b.row - c.row))[0];
    if (!egg) continue;
    const guard = eggGuardOf(egg, list); let raider = c;
    if (guard) { const r = resolveEggRaid(c, guard); list = list.map(o => o.id === guard.id ? r.guard : o.id === c.id ? r.raider : o);
      if (!r.won) { lines.push(`${guard.name} drove ${c.name} away from the eggs`); continue; } raider = r.raider; }
    list = list.filter(o => o.id !== egg.id).map(o => o.id === c.id ? { ...raider, fullness: Math.min(1, (raider.fullness ?? 0) + 0.5) } : o);
    lines.push(guard ? `${c.name} got past ${guard.name} and ate an egg` : `${c.name} ate an egg`);
  }
  return { creatures: list, lines };
}
import { kudzoonStep } from "../sim/kudzoon.js";
import { scuffle } from "../sim/scuffle.js";
import { addXp } from "../creatures/leveling.js";
import { levelUpMoves } from "../battle/moves.js";
import { isFriend, addTie } from "../sim/together.js";
import { outranks, rankOrder, REMAINS_EATERS } from "../sim/pecking.js";
import { noteChecked } from "../sim/home.js";
import { tickStatuses, restoreStamina, canHeal } from "../battle/statuses.js";

// ─── Catch-up ─────────────────────────────────────────────────────────────────
// Runs when you come back after the game was closed or hidden. Instead of
// replaying every step, the time away is worked through in one-hour slices:
// plants grow, then each creature ages, gets hungry and, if hungry, walks to
// the nearest plant it eats and grazes it. The land has its own catch-up.
// `ms` is world time (real time away, times the test speed).
// `now`: when the catching up ends (the real clock in the game; the Homebase simulator passes its own,
// so its days and nights come round instead of always being the hours just before you opened it)

// ─── Eating while you're away: one 15-minute round for one creature (Dec 28, Corban) ─────────────────
// Eating takes time: grazing a meal (half a stomach) about 20 minutes, sap or nectar about 5, remains about
// 10; bugs a few a minute where they're thick and slowly where they're thin. A creature eats what it can
// get through in the round. If another creature already ate at the same food this round, they food-fight
// for it first (friends share); the loser goes without this round.
export const ROUND_MS = 15 * 60000;
const PER_MS = { graze: 0.5 / (20 * 60000), sap: 0.5 / (5 * 60000), nectar: 0.5 / (5 * 60000), scrounge: 0.5 / (20 * 60000) };
const BUG_BITE_MS = 30000;
export const bugsPerBite = n => Math.max(0.15, Math.min(3, n / 6));
function feedAway(c, roundMs, ctx) {
  let { plants, critters } = ctx; const { land, creatures, claims, sliceNow } = ctx;
  const dt = dietOf(c), slice = roundMs; let meals = 0;
  const contest = key => {   // true if it may eat here this round
    const h = claims.get(key); if (!h || h === c) { claims.set(key, c); return true; }
    // (Dec 28, Corban) a clearly bigger one, or a hunter, chases a smaller one off without a fight
    if (outranks(h, c)) return false;
    if (outranks(c, h)) { claims.set(key, c); return true; }
    const r = awayFoodFight(h, c); if (r === "share" || r === "b") { claims.set(key, c); return true; }
    return false;
  };
  const capFor = rate => Math.min(0.97, c.fullness + rate * roundMs);
  const bugCap = n => Math.min(0.97, c.fullness + Math.max(1, Math.round(bugsPerBite(n) * roundMs / BUG_BITE_MS)) * PER_CRITTER);
      // (Dec 25) beetles on a Kudzoon close by come first, as while you play
      if (!isPupa(c) && c.fullness < HUNGRY_AT && dt.critters.includes("beetle")) {
        const k = creatures.filter(o => o.species === "kudzoon" && !o.isEgg && !o.diedOf && (o.beetles || 0) >= 3 && Math.hypot(o.col - c.col, o.row - c.row) < 10).sort((a, b) => Math.hypot(a.col - c.col, a.row - c.row) - Math.hypot(b.col - c.col, b.row - c.row))[0];
        if (k) { if (!contest("kz:" + k.id)) return { plants, critters, meals, eggs: ctx.eggs };
          const n = Math.min(Math.floor(k.beetles), Math.max(1, Math.round(bugsPerBite(k.beetles) * roundMs / BUG_BITE_MS)), Math.floor((0.97 - c.fullness) / PER_CRITTER)); if (n > 0) { k.beetles -= n; c.fullness += n * PER_CRITTER; if (canHeal(c)) c.hp = Math.min(1, c.hp + n * PER_CRITTER * 0.5); meals++; } }
      }
      if (!isPupa(c) && c.fullness < HUNGRY_AT && dt.critters.length) {
        let bk = null, bd = Infinity; const reach = reachOf(c.species, sliceNow);
        // (Dec 28, Corban) only spots it remembers, or ground close by that it forages over (within 6 tiles); one bug is enough
        const known = new Set((c.bugSpots || []).map(sp => sp.k));
        // (only remembered spots and the ground within 6 tiles are looked at, not every tile)
        const cand = new Set(known); for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) cand.add((Math.floor(c.col) + dx) + "," + (Math.floor(c.row) + dy));
        for (const key of cand) { if (!critters[key] || countOn(critters, key, dt.critters, reach) < 1) continue;
          if (!known.has(key)) { const [x0, y0] = key.split(",").map(Number); if (Math.hypot(x0 + 0.5 - c.col, y0 + 0.5 - c.row) > 6) continue; } const [x, y] = key.split(",").map(Number), d = Math.hypot(x + 0.5 - c.col, y + 0.5 - c.row); if (d < bd) { bd = d; bk = key; } }
        if (bk) {
          if (!contest("bug:" + bk)) return { plants, critters, meals, eggs: ctx.eggs };
          const r = eatCritters(critters, bk, dt.critters, c.fullness, bugCap(countOn(critters, bk, dt.critters, reach)), reach); if (DIGGERS.has(c.species) && r.eaten) DUG.set(bk, Date.now() + DUG_MS);
          // (Dec 30) a Clattershell digs up some eggs as it goes
          if (DIGGERS.has(c.species) && ctx.eggs) { const de = digEggs(ctx.eggs, bk, dt.critters, c.fullness + r.gained); ctx.eggs = de.eggs; r.gained += de.gained; }
          if (r.gained > 0) {
            critters = r.colonies; c.fullness += r.gained; if (canHeal(c)) c.hp = Math.min(1, c.hp + r.gained * 0.5); meals++;
            const [x, y] = bk.split(",").map(Number); c.col = x + 0.5; c.row = y + 0.6; c.state = "wander"; c.targetId = null;
            { const left2 = countOn(critters, bk, dt.critters, reach), at = ctx.clockAt ?? 0; let list = (c.bugSpots || []).filter(sp => sp.k !== bk); if (left2 >= 1) list.push({ k: bk, n: left2, at }); c.bugSpots = list.sort((a, b) => b.n - a.n).slice(0, 8); }
          }
        } else if (!dt.hunts && !c.air && !c.perch) {
          // (Dec 28, Corban) nothing it knows of and nothing close: it forages, moving 3–7 tiles off in some
          // direction over the hour, and finds what's there next hour (about what it covers while you watch)
          // (Dec 29, Corban) it remembers where it searched and found nothing (cleared once it isn't hungry)
          // and heads somewhere it hasn't been, farther out if everything close is checked
          c.checked = noteChecked(c.checked, Math.floor(c.col) + "," + Math.floor(c.row));
          const been = c.checked.map(k => k.split(",").map(Number)), fresh = (x, y) => !been.some(([bx, by]) => Math.hypot(bx - x, by - y) < 3);
          let pick = null;
          for (const mul of [1, 1.5]) { for (let i = 0; i < 10 && !pick; i++) { const a = Math.random() * Math.PI * 2, d = Math.max(1, (3 + Math.random() * 4) * mul * roundMs / HOUR), x = Math.floor(c.col + Math.cos(a) * d), y = Math.floor(c.row + Math.sin(a) * d), cell = land.cells[y]?.[x];
            if (cell && !cell.water && !cell.edge && !cell.mother && fresh(x, y)) pick = [x, y]; } if (pick) break; }
          if (pick) { c.col = pick[0] + 0.5; c.row = pick[1] + 0.6; }
        }
      }
      if (!isPupa(c) && c.fullness < HUNGRY_AT && !dt.sun) {
        const howOf = (p, scrounge) => {
          if (p.dead || p.stage < 2) return null;
          if (dt.sap.includes(p.species)) return p.stage === 3 && p.energy > 0.2 ? "sap" : null;
          if (dt.nectar.includes(p.species)) return p.stage === 3 && (p.nectar ?? 1) > 0.2 ? "nectar" : null;
          if (dt.graze.includes(p.species)) return p.energy > 0.2 ? "graze" : null;
          return null;
        };
        const nearest = scrounge => { let best = -1, bd = Infinity, how = null; plants.forEach((p, i) => { const h = howOf(p, scrounge); if (!h) return; const d = Math.hypot(p.col - c.col, p.row - c.row);
          // (Dec 28) only plants it can see (about 10 tiles) or remembers; trees for sap anywhere
          if (h !== "sap" && d > 10 && !(c.plantSpots || []).some(sp => sp.id === p.id)) return; if (d < bd) { bd = d; best = i; how = h; } }); return { best, how }; };
        let { best, how } = nearest(false);
        // (Dec 28) nothing in sight or remembered: it wanders off to look, like a bug-eater foraging
        if (best < 0 && (dt.graze.length || dt.nectar.length) && !dt.critters.length && !dt.hunts) {
          for (let i = 0; i < 8; i++) { const a = Math.random() * Math.PI * 2, d = Math.max(1, (3 + Math.random() * 4) * roundMs / HOUR), x = Math.floor(c.col + Math.cos(a) * d), y = Math.floor(c.row + Math.sin(a) * d), cell = land.cells[y]?.[x];
            if (cell && !cell.water && !cell.edge && !cell.mother) { c.col = x + 0.5; c.row = y + 0.6; break; } }
        }
        if (best >= 0) {
          if (!contest("plant:" + plants[best].id)) return { plants, critters, meals, eggs: ctx.eggs };
          const p = plants[best], r = eatPlant(p, c.fullness, capFor(PER_MS[how] || PER_MS.graze), how === "sap" ? "sap" : how === "nectar" ? "nectar" : "graze", 1, how === "sap" && lifeStage(c).id === "baby");
          if (r.gained > 0) {
            c.fullness += r.gained; if (canHeal(c)) c.hp = Math.min(1, c.hp + r.gained * 0.5); meals++;
            plants = plants.map((q, i) => i === best ? r.plant : q).filter(q => !q.dead);
            c.plantSpots = [{ id: p.id, at: ctx.clockAt ?? 0 }, ...(c.plantSpots || []).filter(sp => sp.id !== p.id)].slice(0, 8);
            c.col = p.col + (Math.random() - 0.5) * 0.6; c.row = p.row + 0.3; c.state = "wander"; c.targetId = null;
          }
        }
      }
  // (Dec 30, Corban) Lean times: nothing of its own this round and it has really looked (12 empty spots, or
  // below 30%; hunters below 10%): it falls back on its species' lean food, worth half and only up to 50%
  // full, and it can't breed for a day after.
  const lean = !meals && !isPupa(c) && c.fullness < HUNGRY_AT && goesLean(c) ? leanDietOf(c) : null;
  if (lean) {
    const reach = reachOf(c.species, sliceNow), at = ctx.clockAt ?? 0, v = SCROUNGE_YIELD;
    let bk = null, bd = Infinity;
    if (lean.critters.length) {
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        const key = (Math.floor(c.col) + dx) + "," + (Math.floor(c.row) + dy), d = Math.hypot(dx, dy);
        if (d <= 6 && d < bd && critters[key] && countOn(critters, key, lean.critters, reach) >= 1) { bd = d; bk = key; }
      }
      // (Dec 30, Corban) and lean spots it remembers, farther off
      for (const sp of c.bugSpots || []) { if (!sp.lean || !critters[sp.k] || countOn(critters, sp.k, lean.critters, reach) < 1) continue;
        const [x, y] = sp.k.split(",").map(Number), d = Math.hypot(x + 0.5 - c.col, y + 0.5 - c.row); if (d < bd) { bd = d; bk = sp.k; } }
    }
    let pi = -1, pd = Infinity;
    if (lean.graze.length) plants.forEach((p, i) => { if (p.dead || p.stage < 2 || p.energy <= 0.2 || !lean.graze.includes(p.species)) return; const d = Math.hypot(p.col - c.col, p.row - c.row); if (d <= 10 && d < pd) { pd = d; pi = i; } });
    if (bk && bd <= pd && contest("bug:" + bk)) {
      const want = Math.min(LEAN_CAP, c.fullness + Math.max(0, bugCap(countOn(critters, bk, lean.critters, reach)) - c.fullness) * v);
      const r = eatCritters(critters, bk, lean.critters, c.fullness, c.fullness + (want - c.fullness) / v, reach);
      if (r.eaten) { critters = r.colonies; c.fullness += r.gained * v; meals++; c.leanUntil = at + LEAN_MS; const [x, y] = bk.split(",").map(Number); c.col = x + 0.5; c.row = y + 0.6; }
    } else if (pi >= 0 && contest("plant:" + plants[pi].id)) {
      const p = plants[pi], r = eatPlant(p, c.fullness, Math.min(LEAN_CAP, capFor(PER_MS.graze)), "graze", v);
      if (r.gained > 0) { c.fullness += r.gained; meals++; c.leanUntil = at + LEAN_MS; plants = plants.map((q, i) => i === pi ? r.plant : q).filter(q => !q.dead); c.col = p.col + (Math.random() - 0.5) * 0.6; c.row = p.row + 0.3; }
    }
  }
  return { plants, critters, meals, eggs: ctx.eggs };
}

// Two after the same food this round: friends share; otherwise a scuffle to half health (as at home), the
// winner 2 wins' experience and the loser 1, and they lean toward rivals. Returns "share", "a" or "b".
// (Dec 28, Corban) Remains while you're away, each round: scavengers that would go to a carcass (hungry and
// within about 15 tiles, or below 90% and within 6) take their turn by rank, hunters and the biggest first,
// up to 4 at once; one that something already eating there outranks is chased off and goes without this round.
// Remains are worth what they are while you play (half a stomach for a whole carcass), eaten at that pace.
const REMAINS_PER_MS = 0.5 / (10 * 60000);
function remainsRound(creatures, remains, roundMs) {
  const ate = new Set(); if (!remains?.length) return ate;
  for (const r of remains) {
    if (r.energy <= 0.06) continue;
    const want = creatures.filter(c => !c.isEgg && !isPupa(c) && !c.diedOf && dietOf(c).remains && !ate.has(c)
      && (() => { const d = Math.hypot(c.col - r.col, c.row - r.row); return (c.fullness < HUNGRY_AT && d < 15) || (c.fullness < 0.9 && d < 6); })()).sort(rankOrder);
    const at = [];
    for (const c of want) {
      if (at.length >= REMAINS_EATERS || r.energy <= 0.06) break;
      if (at.some(e => outranks(e, c))) continue;
      at.push(c);
      const res = eatPlant({ ...r, species: "remains", stage: 3 }, c.fullness, Math.min(0.97, c.fullness + REMAINS_PER_MS * roundMs));
      r.energy = res.plant.energy; c.fullness += res.gained; if (canHeal(c)) c.hp = Math.min(1, c.hp + res.gained * 0.5);
      c.col = r.col + (Math.random() - 0.5) * 1.6; c.row = r.row + (Math.random() - 0.5) * 1.6; ate.add(c);
    }
  }
  return ate;
}

function awayFoodFight(a, b) {
  if (isFriend(a, b)) return "share";
  // (a hurt one, below 60% health, won't fight: the newcomer backs off, or a hurt holder lets it eat; no experience)
  if ((b.hp ?? 1) < 0.6) return "a";
  if ((a.hp ?? 1) < 0.6) return "b";
  const r = scuffle(a, b, { giveUpAt: 0.5, maxRounds: 30 }), aw = r.winner === "a";
  const learn = (x, xp) => { if (!xp) return; const g = addXp(x, Math.max(1, Math.round(xp))), up = levelUpMoves(x, g.level); Object.assign(x, { xp: g.xp, level: g.level, moves: up.moves, learned: up.learned }); };
  a.hp = Math.max(0.05, Math.min(a.hp ?? 1, r.aHp)); b.hp = Math.max(0.05, Math.min(b.hp ?? 1, r.bHp));
  learn(a, r.aXp * (aw ? 2 : 1)); learn(b, r.bXp * (aw ? 1 : 2));
  Object.assign(a, addTie(a, b.id, -3)); Object.assign(b, addTie(b, a.id, -3));
  return aw ? "a" : "b";
}

export function catchUp(state, land, ms, now = Date.now()) {
  ms = Math.max(0, Math.min(ms, MAX_CATCHUP_MS));
  const plantStats = { sprouted: 0, matured: 0, spread: 0, died: 0 };
  if (ms < 1000) return { state, report: null, plantStats };

  let plants = state.plants, critters = state.critters || {}, eggs = state.critterEggs || seedEggs(critters);   // (Dec 30: eggs in the ground)
  loadAcorns(state.acorns);
  const eatsAcorns = state.creatures.some(c => !c.isEgg && (dietOf(c).graze.includes("acorns") || leanDietOf(c)?.graze.includes("acorns")));
  const treesFor = at => (loadTreeSap(state.treeSap), 0) || state.creatures.some(c => !c.isEgg && dietOf(c).sap.length) ? treeSapPlants(land, at) : [];   // (Dec 28: land trees give sap too)
  const grew = [], weakNow = new Set();
  let meals = 0;
  let creatures = state.creatures.map(c => ({ ...c }));
  const laid = [], hatched = [], paired = [], deaths = [], failed = [], hunts = [];
  let rest = { vine: state.vine, pack: state.pack, holding: state.holding, trip: state.trip, remembered: state.remembered || [], remains: (state.remains || []).map(r => ({ ...r })) };
  const nest = nestFinder(land);
  let t = state.clock || 0;
  for (let left = ms; left > 0; left -= HOUR) {
    const slice = Math.min(HOUR, left);
    const g = growPlants(plants, land, slice); plants = g.plants;
    const gc = growCritters(critters, land, plants, rest.remains, slice, eggs); critters = gc.colonies; plants = gc.plants; eggs = gc.eggs;
    for (const k in plantStats) plantStats[k] += g.stats[k];
    const sliceNow = now - left + slice / 2;
    plants = [...plants, ...treesFor(sliceNow)];   // (Dec 28: the land's trees, for sap drinkers)
    if (eatsAcorns) plants = [...plants, ...acornPlants(land, plants, sliceNow)];   // (Dec 30: acorns under the oaks)
    for (const c of creatures) {
      if (c.isEgg) continue;
      c.age += slice;
      const st = lifeStage(c);
      if (st.id !== c.stageId) { c.stageId = st.id; grew.push(`${c.name} grew into ${aStage(st)}`); if (isPupa(c)) c.pupaCell = pupaCellAt(land, c); }
      c.fullness = Math.max(0, c.fullness - slice * hungerRate(c));
      if (c.hp < 1 && canHeal(c)) c.hp = Math.min(1, c.hp + slice / (3 * HOUR));
      if (c.statuses?.length) Object.assign(c, tickStatuses(c, slice, 2, { home: true }));
      if ((c.stamina ?? 1) < 1 || c.fatigued) Object.assign(c, restoreStamina(c, slice, 2));
      // Eating by diet: Kudzoon basks; insect-eaters forage the nearest colony with enough of
      // what they eat; others graze, drink sap or sip nectar at the nearest plant they eat;
      // with nothing they eat at home, they scrounge moss or cattail at half the value
      const dt = dietOf(c);
      // (Dec 13) A hungry Kudzoon in shade creeps out to the sunniest open spot within 8 tiles,
      // as it would while you play (it used to stay put while you were away, and could starve under trees)
      if (dt.sun && !isPupa(c) && c.fullness < HUNGRY_AT && land?.cells) {
        const here = sunGain(land.cells[Math.floor(c.row)]?.[Math.floor(c.col)], 1);
        let best = null, bs = here * 1.2;
        for (let dr = -8; dr <= 8; dr++) for (let dc = -8; dc <= 8; dc++) {
          const r = Math.floor(c.row) + dr, cc = Math.floor(c.col) + dc, cell = land.cells[r]?.[cc], d = Math.hypot(dc, dr);
          if (!cell || d > 8) continue;
          const v = sunGain(cell, 1) / (1 + d * 0.03);
          if (v > bs) { bs = v; best = { col: cc + 0.5, row: r + 0.5 }; }
        }
        if (best) { c.col = best.col; c.row = best.row; c.state = "wander"; c.targetId = null; c.path = null; c.spot = null; }
      }
      if (dt.sun && !isPupa(c)) c.fullness = Math.min(1, c.fullness + slice * sunGain(land?.cells[Math.floor(c.row)]?.[Math.floor(c.col)], homeDayAt(now - left + slice / 2)));
      const cell = land?.cells[Math.floor(c.row)]?.[Math.floor(c.col)];
      c.habitat = habitatFit(c, cell) * 0.5 + (c.habitat ?? 1) * 0.5;
    }
    // (Dec 28, Corban) Eating, in 15-minute rounds: each round every hungry creature eats what it could get
    // through in 15 minutes (eating takes time), the hungriest first; two after the same food in the same
    // round have a food fight for it (friends share). An hour away is four rounds; 15 minutes is one.
    // (past the first two days away, one round an hour, so a long absence still loads quickly)
    { const rounds = ms - left < 2 * 24 * HOUR ? Math.max(1, Math.round(slice / ROUND_MS)) : 1, roundMs = slice / rounds;
      for (let rd = 0; rd < rounds; rd++) {
        const claims = new Map();
        for (const c of creatures) if (c.checked && c.fullness >= HUNGRY_AT) c.checked = null;   // (Dec 29) not hungry: forget checked tiles
        const rmEaten = remainsRound(creatures, rest.remains, roundMs);   // (Dec 28) carcasses first: the big ones eat, smaller ones get what's left
        const order = creatures.filter(c => !c.isEgg && !isPupa(c) && c.fullness < HUNGRY_AT && !rmEaten.has(c)).sort((a, b) => a.fullness - b.fullness);
        for (const c of order) {
          if (c.fullness >= HUNGRY_AT) continue;
          const r = feedAway(c, roundMs, { land, plants, critters, eggs, creatures, claims, sliceNow, rd, clockAt: t + (rd + 1) * roundMs });
          if (r.eggs) eggs = r.eggs;
          plants = r.plants; critters = r.critters; meals += r.meals;
        }
      }
      for (const c of creatures) if (!c.isEgg) { if (c.fullness < WEAK_AT) weakNow.add(c.name); else weakNow.delete(c.name); }
    }
    // Hunting (stage 15): hungry hunters with no easy food may hunt, the same as while you play
    keepTreeSap(plants, sliceNow); keepAcorns(plants, sliceNow); plants = plants.filter(p => !p._treeSap && !p._acorns);
    { const h = awayHunts(creatures, plants, rest.remains, critters, slice, land); creatures = h.creatures; hunts.push(...h.lines); }
    // (Dec 26) egg raiders take eggs while you're away too, past a guard only if they win; orphans are taken in
    { const r = awayEggRaids(creatures, slice); creatures = r.creatures; hunts.push(...r.lines); }
    { const [c2, adopted] = adoptOrphans(creatures); creatures = c2; hunts.push(...adopted.map(a => a.text)); }
    // Kudzoon: browsing and leaf beetles
    { const z = kudzoonStep(creatures, critters, slice); creatures = z.creatures; critters = z.critters; }
    // Pairs court, lay and eggs hatch
    t += slice;
    reserveNames([...(state.lost || []).map(l => l.c?.name), ...(state.stored || []).map(c => c.name)]);
    const b = stepBreeding(creatures, land, slice, t, { away: true, nest });
    creatures = b.creatures;
    for (const e of b.events) if (e.type !== "noEggs") (e.type === "laid" ? laid : e.type === "hatched" ? hatched : e.type === "eggFailed" ? failed : paired).push(e);
    // Old age and hunger; remains feed the plants around them and then fade
    const m = stepMortality(creatures, slice);
    const d = applyDeaths({ ...rest, creatures: m.alive }, m.died, t);
    creatures = d.state.creatures; deaths.push(...d.lines);
    rest = { vine: d.state.vine, pack: d.state.pack, holding: d.state.holding, trip: d.state.trip, remembered: d.state.remembered, remains: d.state.remains };
    const rm = stepRemains(rest.remains, plants, land, slice, t);
    rest.remains = rm.remains; plants = rm.plants;
  }

  // (Dec 13) Grouped so a long time away still fits: warnings and deaths first, then one line each for
  // hatchings, eggs laid, new pairs and growing up (each stage); the "grazed N times" line is gone
  const lines = [];
  const alive = new Set(creatures.map(c => c.name)), weakLeft = [...weakNow].filter(n => alive.has(n));
  if (weakLeft.length) lines.push(`${listNames(weakLeft)} ${weakLeft.length === 1 ? "is" : "are"} weak from hunger. Feed ${weakLeft.length === 1 ? "it" : "them"} soon or ${weakLeft.length === 1 ? "it" : "they"} will starve; more plants would help.`);
  lines.push(...hunts.filter(l => !/caught|got past/.test(l)).slice(-6));   // (fights a hunter lost; the kills show as deaths)
  lines.push(...deaths);
  if (hatched.length) lines.push(`${hatched.length} ${hatched.length === 1 ? "egg" : "eggs"} hatched: ${listNames(hatched.map(h => h.name))}`);
  if (laid.length) { const n = laid.reduce((a, l) => a + l.n, 0); lines.push(laid.length === 1 ? `${laid[0].mother} laid ${n} ${n === 1 ? "egg" : "eggs"}` : `${laid.length} mothers laid ${n} eggs: ${listNames(laid.map(l => l.mother))}`); }
  if (failed.length) lines.push(`${failed.length} ${failed.length === 1 ? "egg" : "eggs"} didn't make it on ground that didn't suit ${failed.length === 1 ? "it" : "them"}`);
  if (paired.length) lines.push(`${paired.length === 1 ? "New pair" : "New pairs"}: ${listNames(paired.map(p => `${p.a} & ${p.b}`))}`);
  const byStage = {};
  for (const g of grew) { const m = g.match(/^(.*) grew into (an? .*)$/); if (m) (byStage[m[2]] = byStage[m[2]] || []).push(m[1]); }
  for (const [st, names] of Object.entries(byStage)) lines.push(`${listNames(names)} grew into ${names.length === 1 ? st : st.replace(/^an? /, "") + "s"}`);
  return { state: { ...state, ...rest, plants, critters, critterEggs: eggs, surfaced: [], creatures, clock: (state.clock || 0) + ms, treeSap: savedTreeSap(now), acorns: savedAcorns(now) }, report: { awayMs: ms, lines }, plantStats };
}

// "A", "A and B", "A, B and C"
export const listNames = a => a.length <= 1 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
export function formatDuration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "less than a minute";
  if (m < 60) return m + (m === 1 ? " minute" : " minutes");
  const h = Math.floor(m / 60);
  if (h < 24) return h + (h === 1 ? " hour" : " hours") + (m % 60 ? " " + (m % 60) + " min" : "");
  const d = Math.floor(h / 24);
  return d + (d === 1 ? " day" : " days") + (h % 24 ? " " + (h % 24) + " h" : "");
}
