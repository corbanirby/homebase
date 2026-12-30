import { digEggs } from "./critters.js";
import { COLS, ROWS } from "../config.js";
import { newId } from "../engine/ids.js";
import { isPassable, swimming, wading } from "../world/tiles.js";
import { shallowSet } from "../world/land.js";
export const SWIMMERS = new Set(["shoalclaw"]);   // (Dec 21) can go into the water
// (Dec 22) can wade into the shallows (not deep water) once past babyhood: the swamp ram
export const WADERS = new Set(["ramtarug"]);
export const wades = c => WADERS.has(c.species) && lifeStage(c).id !== "baby";
import { SPECIES, lifeStage, aStage, isPupa, instarOf, moulting, clawGone, turnFacing, awakeTime } from "../creatures/species.jsx";
import { pupaCellAt, canReachPupa, eatsBugs } from "./pupa.js";
import { HOUR, HUNGRY_AT, WEAK_AT, habitatFit, hungerRate } from "../creatures/resident.js";
import { eatPlant, PLANT_SPECIES } from "../plants/plants.js";
import { addXp, strengthOf } from "../creatures/leveling.js";
import { battleStats } from "../battle/engine.js";
import { levelUpMoves } from "../battle/moves.js";
import { scuffle } from "./scuffle.js";
import { PREY, HUNT_AT, isHunter, pickPrey, resolveHunt, hasEasyFood, eatGlimmerwick, resolveEggRaid } from "./hunting.js";
import { eatCritters, countOn, surfaceStep, JAR_MAX, jarCount, critterName, reachOf, PER_CRITTER, DIGGERS, DUG, DUG_MS, surfaceShare } from "./critters.js";
import { dietOf, SCROUNGE_YIELD, leanDietOf, goesLean, LEAN_CAP, LEAN_MS } from "../creatures/diet.js";
import { acornPlants, keepAcorns, loadAcorns, savedAcorns } from "../plants/acorns.js";
import { SOILS } from "../world/land.js";
import { movePlayer, softCollide, bodyRadius } from "./movement.js";
import { likeAt, findSpot, spotContext, pathToSpot } from "./likes.js";
import { sky } from "../world/sky.js";
import { perchBird, birdStep } from "./birds.js";
import { shelterOf, findShelter, shelterPos } from "./shelter.js";
import { habitStep } from "./habits.js";
import { treeSapPlants, keepTreeSap, loadTreeSap, savedTreeSap } from "../plants/treesap.js";
import { stepTies, stepPlay, stepLookouts, playMove, isLookout, isFriend, isRival, addTie, soundAlarm } from "./together.js";
import { rideMother, familyGoal, familyStep, waitsToBeFed, guardSpot, eggGuarded, eggGuardOf, adoptOrphans } from "./family.js";
import { tickStatuses, restoreStamina, canHeal } from "../battle/statuses.js";
import { chaseOffs, outranks } from "./pecking.js";

const STAGE_SPEED = { baby: 0.6, adolescent: 0.85, adult: 1, elder: 0.7 };
const MEAL_TICKS = 60;   // (no longer used for eating, Dec 28)
// (Dec 28, Corban) eating takes time: a bite every 30 seconds; how much a bite gives by food
const BITE_MS = 30000;
const BITE_PER = { graze: 0.5 * BITE_MS / (20 * 60000), scrounge: 0.5 * BITE_MS / (20 * 60000), sap: 0.5 * BITE_MS / (5 * 60000), nectar: 0.5 * BITE_MS / (5 * 60000), remains: 0.5 * BITE_MS / (10 * 60000) };
// bugs in a bite: a few where they're thick, by chance one now and then where they're thin
const biteBugs = n => { const e = Math.max(0.15, Math.min(3, n / 6)); return Math.floor(e) + (Math.random() < e % 1 ? 1 : 0); };

// How a creature would eat this right now (its diet, by species and life stage), or null:
// graze a plant, drink a grown tree's sap, sip a grown flower's nectar, forage a critter
// colony (3+ of the kinds it eats), scavenge remains, or (with nothing it eats anywhere)
// scrounge moss or cattail at half the value
function feedOn(c, p) {
  if (p.dead || p.stage < 2) return null;
  const d = c._diet || dietOf(c);
  if (p._beetles) return d.critters.includes("beetle") && p.n >= 3 ? "beetles" : null;
  if (p._flush) return c.species === "scuffinch" ? "flush" : null;
  if (p._critter) {
    // (Dec 28, Corban) bugs in the ground: only where it remembers finding some, or right under it; one is enough
    if (c._knownBugs && !c._knownBugs.has(p.key)) return null;
    const reach = reachOf(c.species); return d.critters.reduce((t, k) => t + Math.floor((p.col_?.[k] || 0) * reach(k, p.key)), 0) >= 1 ? "critters" : null; }
  if (p.species === "remains") return d.remains && p.energy > 0.2 ? "remains" : null;
  if (d.sap.includes(p.species)) return p.stage === 3 && p.energy > 0.2 ? "sap" : null;
  if (d.nectar.includes(p.species)) return p.stage === 3 && (p.nectar ?? 1) > 0.2 ? "nectar" : null;
  if (d.graze.includes(p.species)) return p.energy > 0.2 ? "graze" : null;
  return null;
}
const edible = (c, p) => !!feedOn(c, p);

// Nearest plant it can actually walk to, and the tiles to walk through (breadth-first over the grid)
function findFood(c, plants, map, avoid = null) {
  // (Dec 25) beetles on a Kudzoon close by come first: they're the easiest meal
  if (!c._beetlesOnly && plants.some(p => (p._beetles || p._flush) && Math.hypot(p.col - c.col, p.row - c.row) < 10 && edible(c, p))) {
    const b = findFood({ ...c, _beetlesOnly: true }, plants.filter(p => p._beetles || p._flush), map, avoid);
    if (b && b.path.length <= 12) return b;
  }
  const food = new Map();
  for (const p of plants) if (edible(c, p) && inSight(c, p) && !(c.backOff && c.backOff.id === p.id && c.backOff.until > (c._clock ?? 0)) && !((c.backOffs?.[p.id] ?? 0) > (c._clock ?? 0))) { const k = Math.floor(p.col) + "," + Math.floor(p.row); if (!food.has(k)) food.set(k, p); }
  if (!food.size) return null;
  const sc = Math.floor(c.col), sr = Math.floor(c.row);
  const prev = new Map([[sc + "," + sr, null]]);
  const queue = [[sc, sr]];
  for (let qi = 0; qi < queue.length; qi++) {
    const [x, y] = queue[qi], k = x + "," + y;
    if (food.has(k)) {
      const path = []; let cur = k;
      while (cur) { path.unshift(cur.split(",").map(Number)); cur = prev.get(cur); }
      return { plant: food.get(k), path: path.slice(1) };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || prev.has(nk)) continue;
      if (!food.has(nk) && (nk === avoid || !isPassable(map, nx + 0.5, ny + 0.5))) continue;
      prev.set(nk, k); queue.push([nx, ny]);
    }
  }
  return null;
}

// ─── One step of life at home ─────────────────────────────────────────────────
// dtMs is how much world time this step stands for (TICK_MS, times the test speed).
// (Dec 22) Walking somewhere with someone standing in the way: it goes round them, turning
// toward whichever side is clearer, instead of pushing into them
// Stirred up by a grazing Ramtarug: the bugs that live in the grass (Dec 28)
const FLUSH_KINDS = ["cricket", "beetle", "worm", "grub"];
const flushKeys = r => { const out = [], c0 = Math.floor(r.col), r0 = Math.floor(r.row); for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) out.push((c0 + dc) + "," + (r0 + dr)); return out; };
// ─── Remembered feeding spots (Dec 28, Corban) ────────────────────────────────────────────────────────
// A bug-eater has no sense of bugs far off: it learns the ground it walks over and keeps its 8 best spots
// (tile, how many it could get, when). Old memories count for less and fade out after two days; a tile it
// finds bare is forgotten. Hungry, it heads for what it knows (or forages).
const BUG_SPOTS = 8, BUG_FORGET = 2 * 24 * 3600000;
function noteBugs(c, col, row, critters, clock) {
  const key = Math.floor(col) + "," + Math.floor(row), kinds = dietOf(c).critters, reach = reachOf(c.species);
  const n = kinds.reduce((t, k) => t + Math.floor((critters?.[key]?.[k] || 0) * reach(k, key)), 0);
  let list = (c.bugSpots || []).filter(s => s.k !== key && clock - s.at < BUG_FORGET);
  if (n >= 1) { list.push({ k: key, n, at: clock }); list.sort((a, b) => b.n * fade(b, clock) - a.n * fade(a, clock)); list = list.slice(0, BUG_SPOTS); }
  return list;
}
const fade = (s, clock) => Math.max(0.1, 1 - (clock - s.at) / BUG_FORGET);
function knownBugs(c, col, row, clock, critters = null) {
  const set = new Set((c.bugSpots || []).filter(s => clock - s.at < BUG_FORGET).map(s => s.k));
  set.add(Math.floor(col) + "," + Math.floor(row));
  // (Dec 28, Corban) Glimmerwick larvae hunt by scent, following snail and earthworm slime trails: they
  // know of any within about 5 tiles (the reachable ones; most worms are underground)
  if (c.species === "glimmerwick" && critters && lifeStage(c).id !== "adult") {
    const reach = reachOf(c.species), c0 = Math.floor(col), r0 = Math.floor(row);
    for (let dy = -SCENT_R; dy <= SCENT_R; dy++) for (let dx = -SCENT_R; dx <= SCENT_R; dx++) {
      if (dx * dx + dy * dy > SCENT_R * SCENT_R) continue;
      const k = (c0 + dx) + "," + (r0 + dy), col_ = critters[k]; if (!col_) continue;
      if (Math.floor((col_.snail || 0) * reach("snail", k)) + Math.floor((col_.worm || 0) * reach("worm", k)) >= 1) set.add(k);
    }
  }
  return set;
}
const SCENT_R = 5;
// (Dec 29, Corban) While hungry it remembers the tiles it checked that had nothing (up to 40) and searches
// somewhere it hasn't looked, farther out (up to about 10 tiles) when everything close is checked. The list
// is cleared once it isn't hungry any more: bugs breed and spread, so an empty tile may not stay empty.
export const CHECKED_MAX = 40;
export function noteChecked(list, key) { if ((list || []).includes(key)) return list; return [key, ...(list || [])].slice(0, CHECKED_MAX); }
function forageTile(col, row, map, checked = null, avoid = null) {
  // it looks around as it walks, so ground within about 2 tiles of a checked tile counts as searched:
  // of a handful of places it could go, it heads for the one with the least searched ground around it
  // (Dec 29 fix) and only somewhere it can actually walk to (not across water), path found once
  const been = (checked || []).map(k => k.split(",").map(Number));
  const searched = (c, r) => been.reduce((n, [x, y]) => n + (Math.hypot(x - c, y - r) < 2.5 ? 1 : 0), 0);
  const cands = [];
  for (const [d0, d1] of [[3, 7], [6, 10]]) for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2, d = d0 + Math.random() * (d1 - d0), c = Math.floor(col + Math.cos(a) * d), r = Math.floor(row + Math.sin(a) * d);
    if (isPassable(map, c + 0.5, r + 0.5)) cands.push({ col: c, row: r, n: searched(c, r), far: d0 > 3 });
  }
  cands.sort((a, b) => a.n - b.n || a.far - b.far);
  for (const t of cands.slice(0, 6)) {
    const path = pathToSpot({ col, row }, t, map, avoid);
    if (path && path.length) return { col: t.col, row: t.row, path };
  }
  return null;
}
// (Dec 28 fix, Corban: hungry Shoalclaw shuttled back and forth) every food it backed off from in the last
// hour, not just the latest, so a hurt one doesn't bounce between two patches others are eating at
// (Dec 28, Corban) What a hungry creature knows of: plants and flowers within about 10 tiles or ones it
// remembers eating at; remains within about 15 (they smell); trees for sap anywhere (easy to see); bugs
// as before (remembered spots, the tile it's on, scent for Glimmerwick larvae)
const PLANT_SIGHT = 10, REMAINS_SMELL = 15, PLANT_SPOTS = 8, PLANT_FORGET = 3 * 24 * 3600000;
function inSight(c, p) {
  if (p._critter || p._treeSap || c._noSight) return true;
  const d = Math.hypot(p.col - c.col, p.row - c.row);
  if (p.species === "remains") return d <= REMAINS_SMELL;
  if ((c._diet || dietOf(c)).sap.includes(p.species)) return true;
  return d <= PLANT_SIGHT || (c.plantSpots || []).some(s => s.id === p.id && (c._clock ?? 0) - s.at < PLANT_FORGET);
}
function notePlant(c, id, clock) {
  return [{ id, at: clock }, ...(c.plantSpots || []).filter(s => s.id !== id && clock - s.at < PLANT_FORGET)].slice(0, PLANT_SPOTS);
}
function moreBackOffs(c, pid, clock) {
  const out = { [pid]: clock + HOUR };
  for (const [k, v] of Object.entries(c.backOffs || {})) if (v > clock && Object.keys(out).length < 12) out[k] = v;
  return out;
}
const steerSide = new Map();
function steerRound(c, col, row, mx, my, creatures) {
  const m = Math.hypot(mx, my); if (m < 1e-6) return [mx, my];
  const b = bodyInWay(c, col, row, col + mx / m * 3, row + my / m * 3, creatures);
  if (!b) return [mx, my];
  // (it keeps to the side it picked for a couple of seconds, so it doesn't swing left-right-left)
  const ox = b.o.col - col, oy = b.o.row - row, t = Date.now(), kept = steerSide.get(c.id);
  const side = kept && t < kept.until ? kept.side : (mx * oy - my * ox) > 0 ? -1 : 1, a = side * 1.2;
  steerSide.set(c.id, { side, until: kept && t < kept.until ? kept.until : t + 2000 });
  const ca = Math.cos(a), sa = Math.sin(a);
  return [mx * ca - my * sa, mx * sa + my * ca];
}

// (Dec 22) Another creature's body in the way of one walking toward (gx, gy): close ahead of it,
// and standing still or near the goal itself. Family and mates don't count.
function bodyInWay(c, col, row, gx, gy, creatures) {
  const dx = gx - col, dy = gy - row, dg = Math.hypot(dx, dy) || 1, rc = bodyRadius(c);
  for (const o of creatures) {
    if (o.id === c.id || o.dead || o.isEgg || o.pupaCell || o.air || o.perch || o.riding != null || o.id === c.mateId || o.motherId === c.id || c.motherId === o.id) continue;
    const ox = o.col - col, oy = o.row - row, od = Math.hypot(ox, oy), reach = (rc + bodyRadius(o)) * 1.2;
    if (od > reach || (ox * dx + oy * dy) / (od || 1) / dg < 0.3) continue;
    const still = Math.abs(o.dcol || 0) + Math.abs(o.drow || 0) < 0.01;
    const atGoal = Math.hypot(o.col - gx, o.row - gy) < reach;
    if (still || atGoal) return { o, atGoal };
  }
  return null;
}

export function simulateHome(state, tick, input, map, land, dtMs) {
  let { creatures, floats, events } = state;
  // Food on the ground: plants, plus remains (stage 3, so scavengers can graze them)
  let critters = state.critters || {}, critterEggs = state.critterEggs || {};
  let plants = [...state.plants, ...(state.remains || []).map(r => ({ ...r, species: "remains", stage: 3, _remains: true })),
    // Critter colonies, as food for insect-eaters
    ...Object.entries(critters).map(([key, col]) => { const [c, r] = key.split(",").map(Number); return { id: "cr:" + key, key, col_: col, _critter: true, species: "critters", col: c + 0.5, row: r + 0.6, stage: 3, energy: 1 }; }),
    // (Dec 25, Corban) Leaf beetles on a Kudzoon, as a meal for insect-eaters that eat beetles
    ...creatures.filter(k => k.species === "kudzoon" && !k.isEgg && !k.diedOf && (k.beetles || 0) >= 3).map(k => ({ id: "kb:" + k.id, kid: k.id, n: k.beetles, _critter: true, _beetles: true, species: "beetles", col: k.col, row: k.row, stage: 3, energy: 1 }))];
  const beetlesEaten = new Map();   // Kudzoon id -> beetles eaten off it this tick
  // (Dec 26, Corban) A grazing Ramtarug stirs up crickets and beetles: a Scuffinch by it eats them, and picks
  // pests off the Ramtarug while it's there (a little health back), like cattle egrets and oxpeckers
  // (Dec 28, Corban) The bugs it stirs up are the real ones living under and around it (its tile and the 8
  // next to it): a grazing Ramtarug makes them easy to find in one place, but ground eaten bare has none
  for (const r of creatures) if (r.species === "ramtarug" && r.state === "eat" && !r.isEgg && !r.diedOf && !r.asleep) {
    const keys = flushKeys(r), n = keys.reduce((t, k) => t + FLUSH_KINDS.reduce((a, kind) => a + Math.floor((critters[k]?.[kind] || 0) * surfaceShare(kind)), 0), 0);
    if (n >= 3) plants.push({ id: "fl:" + r.id, rid: r.id, keys, n, _critter: true, _flush: true, species: "flushed bugs", col: r.col, row: r.row, stage: 3, energy: 1 });
  }
  // (Dec 28) the land's own grown trees give sap too, when anyone here drinks it
  if (land && creatures.some(c => !c.isEgg && dietOf(c).sap.length)) { loadTreeSap(state.treeSap); plants.push(...treeSapPlants(land)); }
  // (Dec 30, Corban) acorns under the grown oaks, when anyone here eats them (or might in lean times)
  if (land && creatures.some(c => !c.isEgg && (dietOf(c).graze.includes("acorns") || leanDietOf(c)?.graze.includes("acorns")))) { loadAcorns(state.acorns); plants.push(...acornPlants(land, plants)); }
  const pestsPicked = new Set();
  let newFloats = floats.filter(f => tick - f.tick < 45);
  const newEvents = [];
  const player = movePlayer(state.player, input, creatures, map);
  const clock = (state.clock || 0) + dtMs;

  const byId = new Map(creatures.map(c => [c.id, c]));
  const likeCtx = land ? spotContext(land, plants) : null;
  // Dusk and night at home (for night flyers)
  const homeDay = sky("home").day, dusk = homeDay < 0.6;
  const surfacedEaten = new Set();
  // Things creatures leave about (part 7: dug earth, mud chimneys), each for a while
  const props = (state.props || []).filter(p => p.until > clock);
  // (shelters already taken, so two creatures don't sleep in the same one)
  const shelterKeys = creatures.filter(o => o.shelter).map(o => [o.id, o.shelter.col + "," + o.shelter.row]);
  const shallows = land && creatures.some(wades) ? shallowSet(land) : null;
  const moved = creatures.map(c => { swimming(SWIMMERS.has(c.species)); wading(shallows && wades(c) ? shallows : null); try { return moveOne(c); } finally { swimming(false); wading(null); } })
    .map(c => beetlesEaten.has(c.id) ? { ...c, beetles: Math.max(0, (c.beetles || 0) - beetlesEaten.get(c.id)) } : c)   // (Dec 25) beetles picked off Kudzoon
    .map(c => pestsPicked.has(c.id) ? { ...c, hp: Math.min(1, (c.hp ?? 1) + 0.01) } : c);   // (Dec 26) pests picked off a Ramtarug
  function moveOne(c) {
    if (c.isEgg) return c; // eggs sit where they were laid
    let { col, row, dcol, drow, age, fullness, hp, habitat, wanderTimer, state: cs, targetId, biteTimer, stageId, path, stall = 0 } = c;
    // Growing up
    age += dtMs;
    const st = lifeStage({ age, maxAge: c.maxAge, species: c.species });
    // A Glimmerwick pupa stays where the glowworm was, buried or in a mud dome; one that
    // became a pupa somewhere else (carried, caught) lies exposed
    const pupa = isPupa({ ...c, age });
    let pupaCell = pupa ? c.pupaCell : undefined;
    if (st.id !== stageId) {
      stageId = st.id;
      if (pupa) pupaCell = pupaCellAt(land, c);
      newFloats.push({ id: newId(), col, row, text: `${c.name} is now ${aStage(st)}!${pupa ? (pupaCell === "dome" ? " It walls itself into a mud dome." : " It digs into the soil.") : ""}`, color: "#fde68a", tick });
      newEvents.push({ type: "grew", id: c.id, stage: st.id, tick });
      // Grown up: off it goes to find its own place, away from its parents (part 8)
      const par = [c.motherId, c.fatherId].map(id => byId.get(id)).find(p => p && !p.isEgg);
      if (st.id === "adult" && par) { c = { ...c, spot: null, spotPath: null }; newFloats.push({ id: newId(), col, row: row - 0.6, text: `${c.name} leaves ${par.name} to find a place of its own`, color: "#cbd5c0", tick }); }
    }
    if (pupa && !pupaCell) pupaCell = "exposed";
    // Getting hungry, healing, settling into the patch it's on
    fullness = Math.max(0, fullness - dtMs * hungerRate(c) * (c.asleep ? 0.5 : 1)); // (half as hungry asleep)
    if (SPECIES[c.species]?.appetite && dietOf(c).sun) {
      const cell0 = land?.cells[Math.floor(row)]?.[Math.floor(col)];
      fullness = Math.min(1, fullness + dtMs * sunGain(cell0, sky("home").day));
      if (cell0 && !cell0.water) enrich(cell0, dtMs);
    }
    // Resting at home heals fully in about 3 hours
    if (hp < 1 && canHeal(c)) hp = Math.min(1, hp + dtMs / (3 * HOUR));
    const cell = land?.cells[Math.floor(row)]?.[Math.floor(col)];
    // (how much it likes where it is: the wetness that suits it plus its kind's likes)
    const here = land ? likeAt(c, land, plants, col, row, likeCtx) : habitatFit(c, cell);
    habitat += (here - habitat) * Math.min(1, dtMs / (2 * HOUR));
    let spot = c.spot || null, spotPath = c.spotPath || null, spotStall = c.spotStall || 0, flyA = c.flyA;
    // Riding on its mother (part 8: family.js): it goes where she goes (placed on her after everyone moves)
    const mom = !pupa ? rideMother({ ...c, age, fullness }, byId) : null;
    if (mom) {
      if (c.riding == null) newFloats.push({ id: newId(), col, row: row - 0.4, text: `${c.name} climbs on ${mom.name}`, color: "#fde68a", tick });
      let out = { ...c, age, fullness, hp, habitat, stageId, state: "wander", targetId: null, path: null, riding: mom.id, lastCol: col, lastRow: row, spot: null, spotPath: null, habit: null };
      if (c.statuses?.length) out = tickStatuses(out, dtMs, 2, { home: true });
      if ((c.stamina ?? 1) < 1 || c.fatigued) out = restoreStamina(out, dtMs, 2);
      return out;
    }
    if (c.riding != null) { c = { ...c, riding: null }; col = c.col + 0.4; } // (climbs off beside her)
    // Family pulls it this way while it idles (following its mother, sitting by its eggs, bringing food)
    // Coming to greet you after a trip (bond, Dec 13): it walks over, shows a heart, and goes back to what it was doing
    if (c.greetUntil != null && (tick > c.greetUntil || cs !== "wander" || c.greetUntil - tick > 2000)) c = { ...c, greetUntil: null };   // (and a stale one from before a reload)
    // (Dec 29 fix) a hungry one drops whatever habit it was in the middle of and goes to find food
    if (c.habit && fullness < HUNGRY_AT) c = { ...c, habit: null };
    const pl0 = state.player, greetD = c.greetUntil != null && pl0 ? Math.hypot(pl0.col - col, pl0.row - row) : 99;
    if (greetD < 1.9) { newFloats.push({ id: newId(), col, row: row - 0.6, text: "♥", color: "#f472b6", tick }); c = { ...c, greetUntil: null }; spot = null; spotPath = null; }
    const fg = c.greetUntil != null && pl0 ? { col: pl0.col, row: pl0.row, why: "greet" } : !pupa && land ? familyGoal({ ...c, col, row, age, state: cs }, creatures, byId, clock) : null;
    // Birds: in the air, up a tree, or setting off on a flight (see birds.js)
    let birdSet = null;
    if (land && !pupa && (c.air || c.perch || ((cs === "wander" || cs === "seek") && !fg && perchBird({ ...c, age })))) {
      const tp = cs === "seek" ? plants.find(p => p.id === targetId) : null;
      const goal = tp ? { col: tp.col, row: tp.row } : fg ? { col: fg.col, row: fg.row } : cs === "wander" && spot ? { col: spot.col + 0.5, row: spot.row + 0.5 } : null;
      const b = birdStep({ ...c, col, row, fullness }, { map, clock, tick, day: sky("home").day, player, goal });
      if (b?.handled) {
        let out = { ...c, col, row, age, fullness, hp, habitat, stageId, state: cs, targetId, lastCol: col, lastRow: row, ...b.out };
        if (c.statuses?.length) out = tickStatuses(out, dtMs, 2, { home: true });
        if ((c.stamina ?? 1) < 1 || c.fatigued) out = restoreStamina(out, dtMs, 2);
        out.asleep = !!(out.perch && (out.perch.kind === "roost" || !awakeTime(out, homeDay))); // (roosting in a tree for the night)
        return out;
      }
      if (b) birdSet = b.out;
    }
    // (Dec 26) Playing: chasing its playmate round (together.js)
    if (c.playUntil > clock && !pupa && cs === "wander") {
      const pm = playMove({ ...c, col, row }, byId.get(c.playWith), clock, c.dna.speed * (SPECIES[c.species]?.base?.spd ?? 1) * 0.03 * (STAGE_SPEED[st.id] || 1));
      if (pm) { const [mc, mr] = pm, ok = isPassable(map, col + mc, row + mr);
        return { ...c, col: ok ? col + mc : col, row: ok ? row + mr : row, dcol: mc, drow: mr, lastCol: col, lastRow: row, age, fullness, hp, habitat, stageId, state: cs, spot: null, spotPath: null, asleep: false }; }
    }
    // Asleep in its rest time, by its kind's daily rhythm (decided Dec 6): it settles where it is,
    // stays still, and is half as hungry. It wakes when its time comes round, when it gets
    // hungry, or for a while after you pet it.
    // First it goes to its shelter (part 3, Dec 7: shelter.js), if there's one within 8 tiles.
    if (!pupa && cs === "wander" && fullness >= HUNGRY_AT && !awakeTime(c, homeDay) && (c.wakeUntil ?? 0) <= clock && !c.air && !c.perch && !isLookout(c)) {   // (Dec 26: a herd's lookout stays awake)
      let sh = c.shelter || null, shPath = c.shelterPath || null, noSh = !!c.noShelter;
      if (sh && !shelterOf({ ...c, age })) sh = null;
      if (fg?.why === "guard") { sh = null; noSh = true; } // (sitting on its eggs, it sleeps by them)
      if (!sh && !noSh) { shPath = null; const taken = new Set(); for (const [id, k] of shelterKeys) if (id !== c.id) {
        taken.add(k);
        // (Dec 22) big bodies need the tiles beside them too
        const o = byId.get(id); if (o && bodyRadius(o) + bodyRadius(c) > 1) { const [x, y] = k.split(",").map(Number); for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) taken.add((x + ax) + "," + (y + ay)); }
      } sh = findShelter({ ...c, col, row, age }, map, spot, taken, 8, (likeCtx?.heat ?? 0) > 0.3 && wades({ ...c, age }) ? { kind: "shallows" } : null); if (!sh) noSh = true; c = { ...c, shBest: 99, shStall: 0 }; }
      if (sh) {
        const p = shelterPos(sh), d = Math.hypot(p.col - col, p.row - row);
        if (d > 0.12) { // on its way there
          if (!shPath || (!shPath.length && d > 1.2)) shPath = pathToSpot({ col, row }, sh, map) || null;
          if (!shPath && d > 1.2) { sh = null; noSh = true; }
          // (Dec 22) someone lying in the way near it: it beds down where it is instead of shoving
          else if (d < 3 && bodyInWay(c, col, row, p.col, p.row, creatures)) { sh = null; noSh = true; }
          // (and if the crowd keeps it from getting any closer for a few seconds, it gives up and sleeps here)
          else if ((c.shStall = d > (c.shBest ?? 99) - 0.05 ? (c.shStall || 0) + 1 : 0, c.shBest = Math.min(c.shBest ?? 99, d), c.shStall > 90)) { sh = null; noSh = true; }
          else {
            shPath = shPath || [];
            while (shPath.length && Math.hypot(shPath[0][0] + 0.5 - col, shPath[0][1] + 0.5 - row) < 0.25) shPath = shPath.slice(1);
            const [gx, gy] = shPath.length ? [shPath[0][0] + 0.5, shPath[0][1] + 0.5] : [p.col, p.row], dg = Math.hypot(gx - col, gy - row) || 1;
            const step = Math.min(dg, c.dna.speed * (SPECIES[c.species]?.base?.spd ?? 1) * 0.03 * (STAGE_SPEED[st.id] || 1));
            const [mc, mr] = steerRound(c, col, row, (gx - col) / dg * step, (gy - row) / dg * step, creatures);
            return { ...c, col: col + mc, row: row + mr, dcol: mc, drow: mr, lastCol: col, lastRow: row, age, fullness, hp, habitat, stageId, state: cs, spot, ...birdSet, asleep: false, shelter: sh, shelterPath: shPath, noShelter: false, burrowed: false };
          }
        }
      }
      let out = { ...c, col, row, dcol: 0, drow: 0, age, fullness, hp, habitat, stageId, state: cs, lastCol: col, lastRow: row, spot, ...birdSet, asleep: true, shelter: sh, shelterPath: null, noShelter: noSh, burrowed: sh?.kind === "burrow" };
      if (c.statuses?.length) out = tickStatuses(out, dtMs, 2, { home: true });
      if ((c.stamina ?? 1) < 1 || c.fatigued) out = restoreStamina(out, dtMs, 2);
      return out;
    }
    // Its signature habit now and then (part 7: habits.js), when it's awake, fed and idle
    let habitSet = null;
    if (!pupa && cs === "wander" && !c.air && !c.perch && fullness >= HUNGRY_AT) {
      const hb = habitStep({ ...c, col, row, age }, { map, clock, tick, day: homeDay, props, others: creatures, idle: Math.hypot(c.dcol || 0, c.drow || 0) < 0.002 });
      if (hb) {
        if (hb.prop) props.push(hb.prop);
        if (hb.float) newFloats.push({ id: newId(), col, row: row - 0.3, text: hb.float, color: "#fde68a", tick });
        habitSet = { habit: hb.habit !== undefined ? hb.habit : c.habit ?? null, nextHabit: hb.nextHabit ?? c.nextHabit, howledAt: hb.howledAt ?? c.howledAt, rivalAt: hb.rivalAt ?? c.rivalAt };
        if (hb.busy) {
          let out = { ...c, col, row, dcol: 0, drow: 0, age, fullness, hp, habitat, stageId, state: cs, lastCol: col, lastRow: row, spot, ...birdSet, ...habitSet, asleep: false };
          if (c.statuses?.length) out = tickStatuses(out, dtMs, 2, { home: true });
          if ((c.stamina ?? 1) < 1 || c.fatigued) out = restoreStamina(out, dtMs, 2);
          return out;
        }
      }
    }

    const weak = fullness < WEAK_AT;
    const spd = c.dna.speed * (SPECIES[c.species]?.base?.spd ?? 1) * 0.03 * (STAGE_SPEED[st.id] || 1) * (weak ? 0.4 : 1);
    // Notice when it's trying to walk but not getting anywhere (being nudged aside by you undoes each step)
    stall = cs === "seek" && Math.hypot(col - (c.lastCol ?? -9), row - (c.lastRow ?? -9)) < spd * 0.3 ? stall + 1 : 0;
    // (Dec 28, Corban) it learns the ground it walks over: how many bugs it could get on this tile
    if ((tick + c.id) % 6 === 0 && !pupa && !c.air && !c.perch && dietOf(c).critters.length) c = { ...c, bugSpots: noteBugs({ ...c, bugSpots: c.bugSpots ?? byId.get(c.motherId)?.bugSpots }, col, row, critters, clock) };   // (a youngster starts from its mother's spots)
    // (Dec 29) hungry: tiles it checks that have nothing go on its checked list; once it isn't hungry, it's cleared
    if (c.checked && c.fullness >= HUNGRY_AT) c = { ...c, checked: null };
    else if ((tick + c.id) % 6 === 0 && !pupa && !c.air && !c.perch && c.fullness < HUNGRY_AT && dietOf(c).critters.length) {
      const key = Math.floor(col) + "," + Math.floor(row);
      if (!(c.bugSpots || []).some(s => s.k === key)) { const l = noteChecked(c.checked, key); if (l !== c.checked) c = { ...c, checked: l }; }
    }
    const lastCol = col, lastRow = row;

    // Hungry: find the nearest plant it eats that it can walk to (looked up again every few seconds)
    // (It walks around the patch you're standing on, and plans again if it gets stuck.)
    if (!pupa && cs !== "eat" && fullness < HUNGRY_AT && (cs === "seek" ? stall > 15 || (tick + c.id) % 100 === 0 : !(c.forageUntil > clock) || (tick + c.id) % 40 === 0) && !waitsToBeFed({ ...c, fullness, age }, creatures, byId, clock)) {
      // (Dec 29 fix) held up on the way to the same food twice: it leaves that food alone for 10 minutes
      if (cs === "seek" && stall > 15 && targetId != null) {
        const n = c.blockedOn?.id === targetId ? c.blockedOn.n + 1 : 1;
        c = { ...c, blockedOn: { id: targetId, n } };
        if (n >= 2) c = { ...c, blockedOn: null, backOffs: { ...(c.backOffs || {}), [targetId]: clock + 10 * 60000 } };
      }
      stall = 0;
      const me = { ...c, col, row, _clock: clock, _diet: dietOf(c), _knownBugs: knownBugs(c, col, row, clock, critters) }, avoid = Math.floor(player.col) + "," + Math.floor(player.row);
      // (hunters only scrounge when nearly starving: hunger is what sends them hunting)
      // (Dec 29, Corban: hungry Scuffinch should be looking for crickets and worms) a bug-eater searches for
      // bugs first; it scrounges what it doesn't normally eat only when desperate (below 30%) or after a good
      // search turns up nothing (12 empty spots checked)
      const bugFirst = me._diet.critters.length && !me._diet.hunts && fullness >= 0.3 && (c.checked?.length || 0) < 12;
      // (Dec 30, Corban) lean times: once it has really looked, it falls back on its species' lean food
      const lean = !bugFirst && goesLean(c, fullness) ? leanDietOf(c) : null;
      const f = me._diet.sun ? null : findFood(me, plants, map, avoid) || (lean ? findFood({ ...me, _scrounge: true, _diet: lean }, plants, map, avoid) : null);
      c = { ...c, lastSearch: { at: clock, found: f ? String(f.plant.id) : null } };
      if (f) { cs = "seek"; targetId = f.plant.id; path = f.path; }
      else {
        if (cs === "seek") { cs = "wander"; targetId = null; path = null; }
        // (Dec 28) a hungry bug-eater with nowhere it knows of goes foraging: off to somewhere a few tiles away,
        // checking the ground as it goes
        // (Dec 28 fix, Corban: hungry ones jittered back and forth) it keeps one foraging target until it gets
        // there or a minute passes, instead of picking a new direction every moment
        if ((me._diet.critters.length || me._diet.graze.length || me._diet.nectar.length) && !me._diet.hunts && !c.air && !c.perch) {
          const ft = c.forageTo, going = ft && clock < (c.forageUntil ?? 0) && Math.hypot(ft.col + 0.5 - col, ft.row + 0.5 - row) > 1;
          if (going) { if (!spot || spot.col !== ft.col || spot.row !== ft.row) { spot = ft; spotPath = null; } }
          else { const t = forageTile(col, row, map, c.checked, avoid); if (t) { spot = { col: t.col, row: t.row }; spotPath = t.path; c = { ...c, forageTo: spot, forageUntil: clock + 60000, noSearch: null }; } else c = { ...c, noSearch: "nowhere it can walk to search from here" }; }
        }
      }
    }
    // (Dec 26, Corban) a scavenger that comes across remains within about 6 tiles eats whenever it's below 90%
    else if (!pupa && cs === "wander" && fullness < 0.9 && dietOf(c).remains && !c.asleep && (tick + c.id) % 30 === 0
      && plants.some(p => p._remains && p.energy > 0.2 && Math.hypot(p.col - col, p.row - row) < 6)) {
      const f = findFood({ ...c, col, row, _clock: clock, _diet: { remains: true } }, plants.filter(p => p._remains && Math.hypot(p.col - col, p.row - row) < 6), map, Math.floor(player.col) + "," + Math.floor(player.row));
      if (f && f.path.length <= 10) { cs = "seek"; targetId = f.plant.id; path = f.path; }
    }
    if (cs === "seek") {
      const t = plants.find(p => p.id === targetId);
      const leanD = leanDietOf(c);
      if (!t || !(edible(c, t) || (leanD && fullness < LEAN_CAP && edible({ ...c, _scrounge: true, _diet: leanD }, t)))) { cs = "wander"; targetId = null; path = null; wanderTimer = 0; }
      else {
        // Walk tile by tile along the path, then straight to the plant
        while (path && path.length > 1 && Math.hypot(path[0][0] + 0.5 - col, path[0][1] + 0.5 - row) < 0.2) path = path.slice(1);
        const [gx, gy] = path && path.length > 1 ? [path[0][0] + 0.5, path[0][1] + 0.5] : [t.col, t.row];
        const d = Math.hypot(t.col - col, t.row - row), dg = Math.hypot(gx - col, gy - row);
        // (Dec 29 fix, Corban: Sparky "going to eat bog moss (1 tile), blocked") one held up by a body or the
        // ground reaches out and eats from about a tile away
        if (d < (t._beetles || t._flush ? 1.6 : t._remains ? 1.2 : stall > 8 || (c.blockedOn?.id === t.id) ? 1.1 : 0.45)) { cs = "eat"; biteTimer = 0; dcol = 0; drow = 0; path = null; }   // (beetles: from beside the Kudzoon, not on top of it)
        else if (dg > 0.0001) { const k = Math.min(spd, dg); dcol = (gx - col) / dg * k; drow = (gy - row) / dg * k; }
      }
    }
    if (cs === "eat") {
      const i = plants.findIndex(p => p.id === targetId);
      const t = plants[i];
      if (!t || t.dead || t.energy < 0.06 || fullness >= 0.97) { cs = "wander"; targetId = null; wanderTimer = 0; }
      else if ((biteTimer = (biteTimer || 0) + dtMs) >= BITE_MS) {
        // (Dec 28, Corban) Eating takes time: a bite every half minute, sized by the food (grazing a meal
        // takes about 20 minutes, sap or nectar 5, remains 10; bugs a few a minute where they're thick and
        // slowly where they're thin). It keeps eating until it's full, the food runs out or it's disturbed.
        biteTimer = 0;
        const before = fullness; let eatingLean = false;
        if (t._flush) {
          // (Dec 26) bugs stirred up by a grazing Ramtarug: a few a bite, and it picks pests off the Ramtarug
          // (Dec 28) taken from the colonies round the Ramtarug, up to 4 a bite
          let want = Math.min(biteBugs(t.n || 0), Math.floor((0.98 - fullness) / PER_CRITTER)), got = 0;
          for (const k of t.keys) { if (want <= 0) break; const r = eatCritters(critters, k, FLUSH_KINDS.filter(x => (SPECIES[c.species]?.critters || []).includes(x)), 0.98 - want * PER_CRITTER, 0.98, reachOf(c.species));
            critters = r.colonies; got += r.eaten; want -= r.eaten; if (r.eaten) surfacedEaten.add(k); }
          if (got > 0) { fullness += got * PER_CRITTER; pestsPicked.add(t.rid); }
          plants = plants.map((p, j) => j === i ? { ...p, n: (t.n || 0) - got, energy: (t.n || 0) - got >= 3 && got > 0 ? 1 : 0 } : p);
        } else         if (t._beetles) {
          // (Dec 25) picking leaf beetles off a Kudzoon's leaves
          const n = Math.min(Math.floor(t.n), biteBugs(t.n), Math.floor((0.98 - fullness) / PER_CRITTER));
          if (n > 0) { fullness += n * PER_CRITTER; if (canHeal(c)) hp = Math.min(1, hp + n * PER_CRITTER * 0.5); beetlesEaten.set(t.kid, (beetlesEaten.get(t.kid) || 0) + n); }
          plants = plants.map((p, j) => j === i ? { ...p, n: t.n - n, energy: t.n - n >= 3 ? 1 : 0 } : p);
        } else if (t._critter) {
          // Insect-eaters: a meal of critters from the colony (10 make a meal)
          // (lean times: its lean bugs, worth half, and only up to 50% full)
          const own = SPECIES[c.species]?.critters || [], leanD = leanDietOf(c);
          const ownHere = countOn(critters, t.key, own, reachOf(c.species));
          eatingLean = ownHere < 1 && !!leanD?.critters.length && fullness < LEAN_CAP;
          const kinds = eatingLean ? leanD.critters : own, here = eatingLean ? countOn(critters, t.key, kinds, reachOf(c.species)) : ownHere;
          const v = eatingLean ? SCROUNGE_YIELD : 1, want = Math.min(eatingLean ? LEAN_CAP : 0.98, fullness + biteBugs(here) * PER_CRITTER * v);
          const r = eatCritters(critters, t.key, kinds, fullness, fullness + (want - fullness) / v, reachOf(c.species)); r.gained *= v; if (DIGGERS.has(c.species) && r.eaten) DUG.set(t.key, Date.now() + DUG_MS);
          // (Dec 30) a Clattershell digs up some eggs as it goes
          if (DIGGERS.has(c.species)) { const de = digEggs(critterEggs, t.key, kinds, fullness + r.gained); critterEggs = de.eggs; r.gained += de.gained; }   // (Dec 26: it turned the ground over)
          critters = r.colonies; fullness += r.gained; if (canHeal(c)) hp = Math.min(1, hp + r.gained * 0.5);
          plants = plants.map((p, j) => j === i ? { ...p, col_: critters[t.key] || {}, energy: critters[t.key] ? 1 : 0 } : p);
          if (r.eaten) surfacedEaten.add(t.key);
        } else {
          const own = feedOn(c, t), leanD = !own && leanDietOf(c);
          eatingLean = !own && !!leanD && !!feedOn({ ...c, _scrounge: true, _diet: leanD }, t);
          const how = own || "graze";
          const r = eatPlant(t, fullness, Math.min(eatingLean ? LEAN_CAP : 0.98, fullness + (BITE_PER[how] || BITE_PER.graze)), how === "sap" ? "sap" : how === "nectar" ? "nectar" : "graze", eatingLean ? SCROUNGE_YIELD : 1, how === "sap" && st.id === "baby");
          fullness += r.gained; if (canHeal(c)) hp = Math.min(1, hp + r.gained * 0.5); // a meal (+50% full) heals 25%
          if (r.gained > 0 && t.species !== "remains") c = { ...c, plantSpots: notePlant(c, t.id, clock) };   // (Dec 28: it remembers where it ate)
          plants = plants.map((p, j) => j === i ? r.plant : p);
        }
        // done when full or the food's gone; two bites with nothing (thin ground) and it moves on
        const tNow = plants[i];
        const empty = !tNow || tNow.dead || (tNow.energy ?? 1) < 0.06 || (tNow._critter && !tNow._flush && !tNow._beetles && !critters[tNow.key]);
        const missed = fullness <= before ? (c.biteMiss || 0) + 1 : 0; c = { ...c, biteMiss: missed };
        // (Dec 30) living on lean food: it can't breed for a day, and it stops at 50% to go on looking
        if (eatingLean && fullness > before) c = { ...c, leanUntil: clock + LEAN_MS };
        if (fullness >= 0.97 || empty || missed >= 2 || (eatingLean && fullness >= LEAN_CAP - 0.005)) {
          // (Dec 29 fix) gave up after two empty bites: it leaves that spot alone for 10 minutes (and counts it as
          // searched) instead of going straight back to the one or two bugs it keeps missing
          if (missed >= 2 && !empty && fullness < 0.97) c = { ...c, backOffs: { ...(c.backOffs || {}), [targetId]: clock + 10 * 60000 }, ...(t._critter && t.key ? { checked: noteChecked(c.checked, t.key) } : {}) };
          cs = "wander"; targetId = null; wanderTimer = 0; c = { ...c, biteMiss: 0 };
        }
      }
    }
    // (Dec 29 fix, Corban: hungry Scuffinch stood still) a weak one still walks off to search for food (at its
    // slow weak pace); before, being too weak to do much meant it waited in place until it starved
    const forageGo = !!c.forageTo && clock < (c.forageUntil ?? 0);
    if (cs === "wander" && land && !pupa && (!weak || forageGo)) {
      // Its favourite spot: look again now and then (or if the spot stopped suiting it), keep the best
      // (a hungry Kudzoon, whose food is the ground it sits on, looks much further: about 12 tiles)
      const sunEater = dietOf(c).sun, hungryKudzu = sunEater && fullness < HUNGRY_AT;
      if (!spot || (tick + c.id * 7) % (hungryKudzu ? 200 : 600) === 0) {
        const s0 = spot ? likeAt(c, land, plants, spot.col, spot.row, likeCtx) : -1;
        const b = findSpot({ ...c, col, row }, land, plants, map, creatures, critters, likeCtx, Math.floor(player.col) + "," + Math.floor(player.row), hungryKudzu ? 12 : undefined);
        if (b && (!spot || b.s > s0 + 0.08 || s0 < 0.3)) { spot = { col: b.col, row: b.row }; spotPath = b.path; }
      }
      // Ant nests bite: it won't stand around on one
      if ((critters[Math.floor(col) + "," + Math.floor(row)]?.ant || 0) >= 8 && wanderTimer > 10) { wanderTimer = 0; spot = null; }
      // Family first (part 8): its spot becomes where its mother is, its eggs are, or the one it's feeding
      if (fg) {
        const T = { col: Math.floor(fg.col), row: Math.floor(fg.row) }, slack = { follow: 2, drift: 3, guard: 0.5, bring: 0.5, greet: 0.5 }[fg.why];
        if (!spot || Math.hypot(spot.col - T.col, spot.row - T.row) > slack) { spot = T; spotPath = null; wanderTimer = Math.min(wanderTimer, 5); }
      }
      // A grown Glimmerwick at dusk and through the night is always in the air around its spot:
      // slow, drifting loops and curves, never settling (by day it rests in the grass like the rest)
      const nightFlyer = dusk && c.species === "glimmerwick" && (st.id === "adult" || st.id === "elder");
      if (spot && nightFlyer) {
        const sx = spot.col + 0.5, sy = spot.row + 0.5, d = Math.hypot(sx - col, sy - row);
        let a = c.flyA ?? Math.random() * Math.PI * 2;
        a += (Math.random() - 0.5) * 0.35 + Math.sin(tick * 0.03 + c.id) * 0.04;
        if (d > 2.5) { const toward = Math.atan2(sy - row, sx - col); let diff = toward - a; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); a += diff * 0.12; }
        const v = spd * 0.6; dcol = Math.cos(a) * v; drow = Math.sin(a) * v;
        // (turn away from what it would bump into rather than stopping)
        if (!isPassable(map, col + dcol * 6, row + drow * 6)) { a += Math.PI * (0.5 + Math.random() * 0.5); dcol = Math.cos(a) * v; drow = Math.sin(a) * v; }
        flyA = a; wanderTimer = 5; spotPath = null;
      } else if (spot) {
        const sx = spot.col + 0.5, sy = spot.row + 0.5, d = Math.hypot(sx - col, sy - row);
        if (d > 1.6) {
          // Heading back to its spot, tile by tile along the way there (it gives up on one it can't reach)
          if (!spotPath || !spotPath.length) spotPath = pathToSpot({ col, row }, spot, map, Math.floor(player.col) + "," + Math.floor(player.row));
          // (Dec 22) Someone already standing at its spot, or in its way close to it: it doesn't shove,
          // it settles where it is if it's near enough, or else looks for another spot
          // (Dec 29 fix, Corban: hungry Scuffinch stood in one place looking around) one out foraging doesn't
          // settle for someone in its way; it steps round them and keeps searching
          const foraging = c.forageTo && clock < (c.forageUntil ?? 0) && spot.col === c.forageTo.col && spot.row === c.forageTo.row;
          const blocker = spotPath && !foraging && bodyInWay(c, col, row, sx, sy, creatures);
          let settled = false;
          if (blocker) { settled = true;
            if (d < 4) { spot = { col: Math.floor(col), row: Math.floor(row) }; spotPath = null; wanderTimer = 60 + Math.random() * 120; }
            else if (blocker.atGoal) {
              const b2 = land && findSpot({ ...c, col, row }, land, plants, map, creatures, critters, likeCtx, spot.col + "," + spot.row);
              if (b2 && b2.path?.length) { spot = { col: b2.col, row: b2.row }; spotPath = b2.path; settled = false; }
              else { spot = { col: Math.floor(col), row: Math.floor(row) }; spotPath = null; wanderTimer = 60 + Math.random() * 120; }
            }
            else settled = false;
          }
          if (settled) { dcol = 0; drow = 0; }
          else if (!spotPath) spot = null;
          else if (spotStall < 0) spotStall++; // (stepping round something in the way)
          else if ((spotStall = Math.hypot(col - (c.lastCol ?? -9), row - (c.lastRow ?? -9)) < spd * 0.3 ? spotStall + 1 : 0) > 20) {
            // Blocked (you, or another creature, in the way): step aside a moment, then try again
            const a = Math.random() * Math.PI * 2; dcol = Math.cos(a) * spd; drow = Math.sin(a) * spd; spotStall = -30; spotPath = null;
          } else {
            while (spotPath.length > 1 && Math.hypot(spotPath[0][0] + 0.5 - col, spotPath[0][1] + 0.5 - row) < 0.25) spotPath = spotPath.slice(1);
            const [gx, gy] = spotPath.length ? [spotPath[0][0] + 0.5, spotPath[0][1] + 0.5] : [sx, sy], dg = Math.hypot(gx - col, gy - row) || 1;
            [dcol, drow] = steerRound(c, col, row, (gx - col) / dg * Math.min(spd, dg), (gy - row) / dg * Math.min(spd, dg), creatures); wanderTimer = 20;
          }
        } else if ((spotPath = null), --wanderTimer <= 0) {
          // Resting at its spot: nearly still; it turns to look another way now and then (one
          // eighth of a turn, like south to south-west), and once in a while takes a step or a short potter
          const roll = Math.random();
          if (roll < 0.45) { dcol = 0; drow = 0; turnFacing(c); wanderTimer = 80 + Math.random() * 160; }
          else if (roll < 0.7) { dcol = 0; drow = 0; wanderTimer = 150 + Math.random() * 250; }
          else { const a = Math.random() * Math.PI * 2, k = roll < 0.9 ? 0.5 : 1; dcol = Math.cos(a) * spd * k; drow = Math.sin(a) * spd * k; wanderTimer = 15 + Math.random() * (roll < 0.9 ? 15 : 45); }
        } else if (d > 1.2 && (dcol || drow)) { dcol = (sx - col) / d * spd * 0.5; drow = (sy - row) / d * spd * 0.5; }
      }
    }
    if (cs === "wander" && !(land && !pupa && (!weak || forageGo) && spot)) {
      // Ant nests bite: it won't stand around on one
      if ((critters[Math.floor(col) + "," + Math.floor(row)]?.ant || 0) >= 8 && wanderTimer > 10) wanderTimer = 0;
      if (--wanderTimer <= 0) {
        // Sometimes stop and stand a while, sometimes amble somewhere
        // A creature with a mate tends to drift back toward it
        const mate = c.mateId != null ? byId.get(c.mateId) : null;
        const md = mate ? Math.hypot(mate.col - col, mate.row - row) : 0;
        if (mate && md > 3 && !weak && Math.random() < 0.6) { dcol = (mate.col - col) / md * spd; drow = (mate.row - row) / md * spd; }
        else if (Math.random() < 0.4 || weak) { dcol = 0; drow = 0; }
        else { const a = Math.random() * Math.PI * 2; dcol = Math.cos(a) * spd; drow = Math.sin(a) * spd; }
        wanderTimer = 40 + Math.random() * 100;
      }
    }
    // A pupa doesn't move at all
    if (pupa) { dcol = 0; drow = 0; cs = "wander"; targetId = null; path = null; wanderTimer = 999; }
    // Step, turning back at water, trees and the edge of the homebase
    if (dcol || drow) {
      // A plant's own patch counts as walkable for the one going to eat it (reeds and wet ground)
      const tp = cs === "seek" ? plants.find(p => p.id === targetId) : null;
      const tk = tp ? Math.floor(tp.col) + "," + Math.floor(tp.row) : "";
      // (Dec 29) one somehow standing inside a tile it can't be on (pushed by a crowd) can walk out of it
      const inside = !isPassable(map, col, row) && !(tk && Math.floor(col) + "," + Math.floor(row) === tk);
      const ok = (x, y) => inside || isPassable(map, x, y) || (tk && Math.floor(x) + "," + Math.floor(y) === tk);
      if (ok(col + dcol, row)) col += dcol; else { dcol = -dcol; if (cs === "wander") wanderTimer = 0; }
      if (ok(col, row + drow)) row += drow; else { drow = -drow; if (cs === "wander") wanderTimer = 0; }
      col = Math.max(0.5, Math.min(COLS - 0.5, col)); row = Math.max(0.5, Math.min(ROWS - 0.5, row));
    }
    let out = { ...c, col, row, dcol, drow, path, stall, lastCol, lastRow, age, fullness, hp, habitat, wanderTimer, state: cs, targetId, biteTimer, stageId, spot, spotPath, spotStall, flyA, ...birdSet, ...habitSet, asleep: false, shelter: null, shelterPath: null, noShelter: false, burrowed: false };
    if (pupa) out.pupaCell = pupaCell; else if (c.pupaCell) delete out.pupaCell;
    // A Shoalclaw moulting into its next size: soft and pale for a few hours, and a lost claw grows back
    if (SPECIES[c.species]?.moults) {
      const n = instarOf(out);
      const regrow = c.clawLost != null && !clawGone(out);
      if ((n >= 1 && n !== (c.instarSeen ?? n) && moulting(out)) || (regrow && moulting(out))) {
        newFloats.push({ id: newId(), col, row, text: `${c.name} is moulting: soft for a few hours${regrow ? ", and its big claw is growing back" : ""}`, color: "#bae6fd", tick });
      }
      if (regrow) { delete out.clawLost; delete out.clawLostAt; }
      out.instarSeen = n;
    }
    // Resting at home, statuses wear off and stamina comes back twice as fast, and poison can't kill
    if (c.statuses?.length) out = tickStatuses(out, dtMs, 2, { home: true });
    if ((c.stamina ?? 1) < 1 || c.fatigued) out = restoreStamina(out, dtMs, 2);
    return out;
  }

  // Riders onto their mothers, carried eggs with theirs, and food brought to the young (part 8)
  let fam = familyStep(moved, creatures, clock, tick, newFloats);
  // (Dec 26) orphaned babies are taken in by a grown one of their kind (checked now and then)
  // (Dec 26) friends and rivals, play, and the herd's lookout (together.js)
  fam = stepTies(fam, clock); fam = stepPlay(fam, clock, tick, newFloats); stepLookouts(fam, clock);
  if (tick % 60 === 0) { const [f2, adopted] = adoptOrphans(fam); fam = f2; for (const a of adopted) newFloats.push({ id: newId(), col: a.c.col, row: a.c.row - 0.6, text: a.text, color: "#fde68a", tick }); }
  // Kudzoons slowly smother the plants right next to them (trees much more slowly)
  const kz = fam.filter(c => !c.isEgg && dietOf(c).sun);
  // (marked here; the plants' own growth does the smothering, as next to grown kudzu)
  plants = plants.map(p => {
    if (p._remains || p._critter || p._treeSap || p.dead) return p;
    const near = kz.some(k => Math.abs(Math.floor(k.col) - Math.floor(p.col)) <= 1 && Math.abs(Math.floor(k.row) - Math.floor(p.row)) <= 1);
    return near === !!p.kzSmother ? p : { ...p, kzSmother: near };
  });

  // Food fights: two hungry creatures at one plant that can't feed them both
  // (Dec 28, Corban) the bigger one, or a hunter, chases smaller ones off first
  const fought0 = foodFights(chaseOffs(fam, plants, clock, tick, newFloats, newId), plants, clock, tick, newFloats, newEvents);
  // Predators: a very hungry hunter with nothing else to eat goes after a creature it can beat
  const fought = predation(fought0, plants, state.remains, clock, tick, newFloats, newEvents, critters, land);

  // Critters surface now and then; ones on a tile an insect-eater just fed on are gone.
  // (Dec 20: at home you scoop one up with Act, see scoopCritter; walking over them leaves them be)
  let surfaced = surfaceStep(critters, (state.surfaced || []).filter(s => !surfacedEaten.has(s.tile)), clock, dtMs);
  const jar = state.jar || {};

  return {
    ...state, clock, player,
    plants: (keepTreeSap(plants), keepAcorns(plants), plants.filter(p => !p._remains && !p._critter && !p._treeSap && !p._acorns)), treeSap: tick % 60 === 0 ? savedTreeSap() : state.treeSap, acorns: tick % 60 === 0 ? savedAcorns() : state.acorns, critters, critterEggs, surfaced, jar,
    // (Dec 28, Corban) a carcass stays until it's eaten up, so several can share it (before, the first bite finished it)
    remains: (state.remains || []).map(r => { const f = plants.find(p => p._remains && p.id === r.id); return f ? { ...r, energy: Math.min(r.energy, f.energy) } : r; }),
    creatures: softCollide(fought, player, map), props,
    floats: newFloats, events: [...events.slice(-30), ...newEvents], tick,
  };
}

// ─── Kudzoon: sun and soil ───────────────────────────────────────────────────
// Out in the open (no tree overhead, not in water) it fills up: about 1 meal a day on
// poor soil, nearly 2 on rich soil; in shade very little. Where it sits, poor soil slowly
// gets richer (kudzu fixes nitrogen): about two days of sitting raises it a step.
const SUN_PER_MS = 0.04 / HOUR;
// (Dec 3) Only while the sun is up: none at night, less at dawn and dusk. The daytime rate is
// doubled so a day's total stays about what it was (about 1 meal on poor soil, nearly 2 on rich).
export function sunGain(cell, daylight = 1) {
  if (!cell || cell.water || cell.edge || daylight <= 0) return 0;
  const fert = SOILS[cell.soil]?.fert ?? 0.3;
  return SUN_PER_MS * 2 * HOME_SUN * daylight * (cell.veg >= 3 ? 0.15 : 0.4 + 0.6 * fert);
}
// (Dec 22, Corban) At home a Kudzoon soaks up the sun twice as fast: about 2 meals a day on poor soil,
// nearly 4 on rich (out on the vine or basking on a trip is unchanged)
export const HOME_SUN = 2;
// (Dec 5) On the vine out in the world, a sun-feeder soaks up light through its pod: a quarter of
// the home rate (like the vine's quarter hunger) and no soil to root in (counted as middling soil).
// About even on a winter day, a slow gain in summer, a slow drain at night.
export const vineSunGain = daylight => daylight > 0 ? SUN_PER_MS * 2 * daylight * 0.7 * 0.25 : 0;
// Basking out on a trip while the game is closed: the home rate on middling ground (k 0.7, or
// 0.15 in a tree's shade) times `mult`
export const awayBaskGain = (daylight, shaded, mult) => daylight > 0 ? SUN_PER_MS * 2 * daylight * (shaded ? 0.15 : 0.7) * mult : 0;
function enrich(cell, ms) {
  if (cell.soil !== "poor" && cell.soil !== "sandy") return;
  cell.enrich = (cell.enrich || 0) + ms / (48 * HOUR);
  if (cell.enrich >= 1) { cell.soil = cell.soil === "sandy" ? "poor" : "rich"; cell.enrich = 0; }
}

// ─── Food fights (decided Nov 23) ─────────────────────────────────────────────
// Two hungry creatures eating at the same plant, when it can't fill them both:
// - if one already won here (it stays dominant for about a day), the other backs off;
// - otherwise temper decides: if either is aggressive (temper gene 0.5+) they scuffle,
//   a short battle off screen that stops when one gives up at half health; if both are
//   calm, the calmer one backs down. The winner eats; the loser looks elsewhere for an hour.
// (Dec 22: they earn more than that fight would pay in the wild: the winner two wins, the loser one)
const DAY_MS = 24 * HOUR;
const FIGHT_TEMPER = 0.5;
function foodFights(creatures, plants, clock, tick, floats, events) {
  const eaters = new Map();
  for (const c of creatures) if (!c.isEgg && c.state === "eat" && c.targetId != null) (eaters.get(c.targetId) || eaters.set(c.targetId, []).get(c.targetId)).push(c);
  if (![...eaters.values()].some(l => l.length > 1)) return creatures;
  const changed = new Map();
  const cur = c => changed.get(c.id) || c;
  for (const [pid, list] of eaters) {
    if (list.length < 2) continue;
    const plant = plants.find(p => p.id === pid); if (!plant) continue;
    const y = PLANT_SPECIES[plant.species]?.food ?? 0.5;
    // (Dec 28) a carcass has room for several; only bites at a plant (or the same patch of bugs) are fought over
    if (plant._remains && list.length <= 4 && plant.energy > 0.1) continue;
    const [a0, b0] = list, a = cur(a0), b = cur(b0);
    // (Dec 26) friends share; rivals always fight
    if (isFriend(a, b)) continue;
    const rivals = isRival(a, b);
    // Enough for both: they share (Dec 29 fix: checked before a hurt one backs off, so it shares too)
    if (!rivals && plant.energy * y >= (0.98 - a.fullness) + (0.98 - b.fullness) * 0.8) continue;
    // (Dec 28, Corban) a hurt one (below 60% health) won't fight: it backs off and eats elsewhere; no
    // experience for either, and it doesn't count toward rivals or who eats first
    if ((a.hp ?? 1) < 0.6 || (b.hp ?? 1) < 0.6) {
      const hurt = (a.hp ?? 1) <= (b.hp ?? 1) ? a : b;
      changed.set(hurt.id, { ...hurt, state: "wander", targetId: null, wanderTimer: 20, backOff: { id: pid, until: clock + HOUR }, backOffs: moreBackOffs(hurt, pid, clock) });
      continue;
    }
    const backOff = (loser, winner, fight) => {
      changed.set(loser.id, { ...loser, state: "wander", targetId: null, wanderTimer: 20, backOff: { id: pid, until: clock + HOUR }, backOffs: moreBackOffs(loser, pid, clock) });
      if (!fight) changed.set(winner.id, { ...winner, dominates: { ...(winner.dominates || {}), [loser.id]: clock + DAY_MS } });
    };
    if ((a.dominates?.[b.id] ?? 0) > clock) { backOff(b, a); continue; }
    if ((b.dominates?.[a.id] ?? 0) > clock) { backOff(a, b); continue; }
    const ta = a.dna?.aggression ?? 0.5, tb = b.dna?.aggression ?? 0.5;
    if (!rivals && Math.max(ta, tb) < FIGHT_TEMPER) { if (ta <= tb) backOff(a, b); else backOff(b, a); continue; }
    // Scuffle
    const r = scuffle(a, b);
    const win = r.winner === "a" ? a : b, lose = r.winner === "a" ? b : a;
    // (Dec 22, Corban: fights at home are rarer and riskier than battles out in the world, so they pay
    // more: the winner of a food fight gets two wins' experience, the loser one)
    const give = (c, hpFrac, xp) => {
      const g = addXp(c, Math.max(1, Math.round(xp))), up = levelUpMoves(c, g.level);
      if (g.level > (c.level || 1)) floats.push({ id: newId(), col: c.col, row: c.row - 0.9, text: `${c.name} grew to Lv${g.level}!`, color: "#93c5fd", tick });
      return { ...c, hp: Math.max(0.05, Math.min(c.hp ?? 1, hpFrac)), xp: g.xp, level: g.level, moves: up.moves, learned: up.learned };
    };
    const w = give(win, r.winner === "a" ? r.aHp : r.bHp, (r.winner === "a" ? r.aXp : r.bXp) * 2);
    const l = give(lose, r.winner === "a" ? r.bHp : r.aHp, r.winner === "a" ? r.bXp : r.aXp);
    // (Dec 26) every fight pushes the two toward being rivals
    changed.set(w.id, { ...addTie(w, l.id, -3), dominates: { ...(w.dominates || {}), [l.id]: clock + DAY_MS } });
    changed.set(l.id, { ...addTie(l, w.id, -3), state: "wander", targetId: null, wanderTimer: 20, biteTimer: 0, backOff: { id: pid, until: clock + HOUR }, backOffs: moreBackOffs(l, pid, clock) });
    const what = plant._remains ? "remains" : (PLANT_SPECIES[plant.species]?.name || "food").toLowerCase();
    const text = `${a.name} and ${b.name} fought over the ${what}: ${w.name} won`;
    floats.push({ id: newId(), col: w.col, row: w.row - 0.6, text, color: "#fca5a5", tick });
    events.push({ type: "fight", a: a.name, b: b.name, winner: w.name, text, tick });
  }
  return changed.size ? creatures.map(c => changed.get(c.id) || c) : creatures;
}

// ─── Predation at home (decided Nov 23; reworked Dec 21 for stage 15, see hunting.js) ─────
// A hunter below half full with no easy food about picks the easiest-looking prey it can see and,
// after a short stalk (no warning), attacks: a battle off screen with the real rules, to the end.
// If it wins, the prey dies (its remains are left for scavengers) and the hunter eats. If not, it
// retreats hurt, won't hunt for a couple of hours, and never goes after that one again.
// Egg raiders (Possumbra, Clattershell) take an unguarded egg; bug-eaters can dig up a pupa they can
// reach, but a Glimmerwick pupa is toxic: the eater is poisoned and never eats one again.
const STALK_MS = 10 * 60000, EGG_STALK_MS = 2 * 60000, HUNT_REST = 2 * HOUR;
export function predation(creatures, plants, remains, clock, tick, floats, events, critters = null, land = null) {
  const changed = new Map(), gone = new Set();
  const cur = c => changed.get(c.id) || c;
  for (const c0 of creatures) {
    if (c0.isEgg || gone.has(c0.id)) continue;
    const c = cur(c0), hunts = isHunter(c), eggEater = !!PREY[c.species]?.eggs, bugs = eatsBugs(c);
    if (!hunts && !eggEater && !bugs) continue;
    // (Dec 26, Corban) an egg raider takes eggs whenever it's hungry (below 60%), easy food or not
    const eggHungry = eggEater && c.fullness < HUNGRY_AT;
    if ((c.fullness >= HUNT_AT && !eggHungry) || (c.huntRest || 0) > clock || c.diedOf) { if (c.stalk) changed.set(c.id, { ...c, stalk: null }); continue; }
    if ((tick + c.id) % 40 !== 0 && !c.stalk) continue;          // looks around now and then
    const dist = o => Math.hypot(o.col - c.col, o.row - c.row);
    const eggOk = o => o.isEgg && !gone.has(o.id) && !(c.beatenBy || []).includes(eggGuardOf(o, creatures.map(cur))?.id ?? -1);
    // (eggs within about 8 tiles come first)
    const nearEgg = eggHungry && !c.stalk ? creatures.map(cur).filter(o => eggOk(o) && dist(o) < 8).sort((a, b) => dist(a) - dist(b))[0] : null;
    const onEgg = c.stalk && creatures.some(o => o.id === c.stalk.id && o.isEgg);   // (already after an egg: keeps at it)
    if (!nearEgg && !onEgg && (c.fullness >= HUNT_AT || hasEasyFood(c, plants, remains, critters))) { if (c.stalk) changed.set(c.id, { ...c, stalk: null }); continue; }
    let prey = c.stalk ? creatures.map(cur).find(o => o.id === c.stalk.id && !gone.has(o.id) && !o.diedOf) : null;
    if (!prey) {
      const live = creatures.map(cur).filter(o => o.id !== c.id && !gone.has(o.id) && !o.diedOf);
      prey = nearEgg
        || live.find(o => canReachPupa(c, o) && !(c.avoid || []).includes(o.species))
        || (eggEater ? live.filter(o => eggOk(o) && dist(o) < 8).sort((a, b) => dist(a) - dist(b))[0] : null)   // (Dec 28: eggs it comes across, within about 8 tiles)
        || (hunts ? pickPrey(c, live, land, clock) : null);
      if (!prey) continue;
      changed.set(c.id, { ...c, stalk: { id: prey.id, at: clock } });
      // (Dec 26) a Scuffinch nearby scolds: everything round the prey is on alert for a while
      if (!prey.isEgg && !isPupa(prey)) { const al = soundAlarm(c, prey, creatures.map(cur), clock);
        if (al) { for (const id of al.ids) { const o = cur(creatures.find(x => x.id === id)); if (o) changed.set(id, { ...o, alertUntil: al.until }); }
          floats.push({ id: newId(), col: al.by.col, row: al.by.row - 0.7, text: `${al.by.name} sounds the alarm!`, color: "#fde68a", tick }); } }
      continue;
    }
    if (clock - c.stalk.at < (prey.isEgg ? EGG_STALK_MS : STALK_MS)) continue;
    if (isPupa(prey)) {
      // A pupa can't run or fight back: if the hunter can still reach it, it's eaten
      if (!canReachPupa(c, prey)) { changed.set(c.id, { ...c, stalk: null }); continue; }
      gone.add(prey.id);
      const toxic = prey.species === "glimmerwick";
      changed.set(c.id, toxic ? { ...eatGlimmerwick(c), stalk: null, state: "wander", targetId: null } : { ...c, stalk: null, fullness: Math.min(1, c.fullness + 0.5), state: "wander", targetId: null });
      changed.set(prey.id, { ...prey, hp: 0, diedOfPoison: true, diedOf: "hunted", killedBy: c.name });
      const text = `${c.name} ${prey.pupaCell === "buried" || prey.pupaCell === "litter" ? "dug up and ate" : "ate"} ${prey.name}${toxic ? ", and was poisoned by it" : ""}`;
      floats.push({ id: newId(), col: prey.col, row: prey.row - 0.6, text, color: "#f87171", tick }); events.push({ type: "hunted", text, tick });
      continue;
    }
    if (prey.isEgg) {
      // (Dec 26) a guard by the egg: the raider has to beat it first
      const guard = eggGuardOf(prey, creatures.map(cur));
      if (guard) {
        const r = resolveEggRaid(c, guard); changed.set(guard.id, r.guard);
        if (!r.won) { changed.set(c.id, { ...r.raider, state: "wander", targetId: null, huntRest: clock + HUNT_REST });
          const text = `${guard.name} drove ${c.name} away from the eggs`;
          floats.push({ id: newId(), col: prey.col, row: prey.row - 0.6, text, color: "#fde68a", tick }); events.push({ type: "eggDefended", text, tick }); continue; }
        changed.set(c.id, r.raider);
      }
      const c2 = cur(c);
      gone.add(prey.id);
      changed.set(c.id, { ...c2, stalk: null, fullness: Math.min(1, c2.fullness + 0.5), state: "wander", targetId: null });
      const text = guard ? `${c.name} got past ${guard.name} and ate an egg` : `${c.name} ate an egg`;
      floats.push({ id: newId(), col: prey.col, row: prey.row - 0.6, text, color: "#fca5a5", tick }); events.push({ type: "eggEaten", text, tick });
      continue;
    }
    const r = resolveHunt(c, { ...prey, alert: (prey.alertUntil ?? 0) > clock }, creatures.map(cur));
    for (const [id, v] of r.changes) changed.set(id, v);
    if (r.killed) gone.add(r.killed); else changed.set(c.id, { ...changed.get(c.id), huntRest: clock + HUNT_REST });
    floats.push({ id: newId(), col: prey.col, row: prey.row - 0.6, text: r.text, color: r.killed ? "#f87171" : "#fde68a", tick }); events.push({ type: r.kind, text: r.text, tick });
  }
  if (!changed.size && !gone.size) return creatures;
  // Eggs eaten are simply gone; creatures killed stay until the deaths step takes them (leaving remains)
  return creatures.filter(c => !(c.isEgg && gone.has(c.id))).map(c => changed.get(c.id) || c);
}

// A surfaced critter at your feet at home, if the jar has room (for the Act button)
export const critterAtFeet = state => jarCount(state.jar || {}) < JAR_MAX ? (state.surfaced || []).find(s => Math.hypot(s.col - state.player.col, s.row - state.player.row) < 0.8) || null : null;
// Scoop it into your critter jar (Dec 20: with Act, not by walking over it)
export function scoopCritter(state, near) {
  const jar = { ...(state.jar || {}), [near.kind]: ((state.jar || {})[near.kind] || 0) + 1 };
  let critters = state.critters || {}; const col = critters[near.tile];
  if (col?.[near.kind]) { const n = col[near.kind] - 1; const nc = { ...col }; if (n < 0.5) delete nc[near.kind]; else nc[near.kind] = n; critters = { ...critters }; if (Object.keys(nc).length) critters[near.tile] = nc; else delete critters[near.tile]; }
  return { state: { ...state, jar, critters, surfaced: (state.surfaced || []).filter(s => s !== near) }, text: `Scooped up a ${critterName(near.kind)} (jar ${jarCount(jar)}/${JAR_MAX})` };
}
