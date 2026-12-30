import { HUNGRY_AT } from "./resident.js";
// (Dec 30, Corban) how full a creature must be to pair, court and lay
export const BREED_AT = 0.4;
import { newId } from "../engine/ids.js";
import { CARRIES_EGGS } from "../sim/family.js";
import { randomDNA } from "./dna.js";
import { SPECIES, lifeStage } from "./species.jsx";
import { HOUR, DAY, habitatFit, conditionOf, pickName } from "./resident.js";
import { deriveMoves, initLearnset, hasLearnset } from "../battle/moves.js";
import { childParts } from "./parts.js";

// ─── Genes in two copies ──────────────────────────────────────────────────────
// Every gene comes in two copies, one from each parent. At birth one copy is
// picked at random to show; the other stays hidden but can be passed on, so a
// hidden copy can come back in a grandchild. Each copy passed on has a small
// chance to mutate a little.
export const GENE_KEYS = ["hue", "saturation", "size", "speed", "lifespan", "fertility", "strength", "aggression", "metabolism", "reproRate", "xpRate", "hpRange", "elemental", "resistance", "stamina", "mainColor", "accentColor"];
const MUTATE_CHANCE = 0.05;
function mutate(key, v) {
  if (Math.random() >= MUTATE_CHANCE) return v;
  if (key === "hue") return (v + (Math.random() - 0.5) * 40 + 360) % 360;
  if (key === "saturation") return Math.max(30, Math.min(100, v + (Math.random() - 0.5) * 20));
  return Math.max(0.05, v * (1 + (Math.random() - 0.5) * 0.2));
}
// Two copies for a creature that has only its shown genes (older saves, wild ones): the hidden copy is a random draw
export function genomeFrom(dna, hidden = randomDNA()) {
  const genome = {}, shown = {};
  for (const k of GENE_KEYS) { genome[k] = [dna[k] ?? hidden[k], hidden[k]]; shown[k] = 0; }
  return { genome, shown };
}
export function ensureGenome(c) {
  if (!c.genome && !c.isEgg) { const { genome, shown } = genomeFrom(c.dna); return { ...c, genome, shown }; }
  // Genes added later (Elemental and Resistance, stage 8): random values, both copies
  const missing = GENE_KEYS.filter(k => !c.genome?.[k]);
  if (!missing.length || !c.genome) return c;
  const genome = { ...c.genome }, dna = { ...c.dna }, shown = { ...(c.shown || {}) }, a = randomDNA(), b = randomDNA();
  for (const k of missing) { genome[k] = [a[k], b[k]]; shown[k] = 0; if (dna[k] == null) dna[k] = a[k]; }
  return { ...c, genome, dna, shown };
}
// What a child gets: one copy from each parent, either of the parent's two
function childGenome(mom, dad) {
  const g = {};
  for (const k of GENE_KEYS) {
    const m = mom.genome?.[k] || [mom.dna[k], mom.dna[k]], d = dad.genome?.[k] || [dad.dna[k], dad.dna[k]];
    g[k] = [mutate(k, m[Math.random() < 0.5 ? 0 : 1]), mutate(k, d[Math.random() < 0.5 ? 0 : 1])];
  }
  return g;
}

// ─── Breeding timings by species ──────────────────────────────────────────────
// Ramtarug (28-day life): courts for about 3 hours, lays half a day later, 2–4
// eggs, eggs hatch in about 2 days, then rests about 4 days. Other species scale
// with their lifespan unless they set their own.
export function breedParams(speciesId) {
  const sp = SPECIES[speciesId] || SPECIES.ramtarug, k = (sp.lifespanDays || 28) / 28;
  return {
    courtMs: 3 * HOUR, layDelayMs: 12 * HOUR * k,
    incubationMs: (sp.incubationDays ?? 2 * k) * DAY,
    restMs: (sp.restDays ?? 4 * k) * DAY,
    clutch: sp.clutch || [2, 4],
  };
}
export const isAdult = c => lifeStage(c).id === "adult";
// Why a creature can or can't breed right now (shown on its card)
export function breedStatus(c, all, clock) {
  if (c.isEgg) return null;
  if (c.noBreed) return "Not breeding (switched off)";
  const st = lifeStage(c).id;
  if (st === "baby" || st === "adolescent") return "Too young to breed";
  if (st === "elder") return "Too old to breed";
  if (c.sex === "F" && c.layAt) return (c.fullness ?? 1) < BREED_AT ? "Will lay eggs once she's fed" : "Will lay eggs soon";
  if ((c.fullness ?? 1) < BREED_AT) return "Not breeding: too hungry (needs to be 40% full)";
  if (c.sex === "F" && c.lastClutch != null && clock - c.lastClutch < breedParams(c.species).restMs)
    return "Resting after laying";
  const mate = c.mateId != null ? all.find(o => o.id === c.mateId) : null;
  if (!mate) return "Ready to breed, no mate yet";
  return "Ready to breed with " + mate.name;
}
// ─── Eggs as chances (Dec 22, Corban) ─────────────────────────────────────────
// Her fertility gene sets how many eggs she can make (her rolls, within her species' range); her life
// sets how many of them come: each roll is a 90% chance, times her condition (Good or better ×1, Fair
// ×0.55, Poor or weak from hunger ×0.2), crowding (down to ×0.2 at the most crowded) and, for the four
// territorial species, ×0.2 without ground of her own. (Dec 23: the 25% floor is gone; it's never zero, but a
// poorly fed, crowded or groundless female can drop to a few percent.) A clutch can come out empty:
// she just didn't lay this time (and doesn't rest), so the pair courts again.
export const EGG_FLOOR = 0;
export function eggRolls(f) {
  const p = breedParams(f.species), fert = Math.max(0, Math.min(1, ((f.dna?.fertility ?? 0.7) - 0.4) / 0.6));
  return Math.max(1, p.clutch[0] + Math.round((p.clutch[1] - p.clutch[0]) * fert));
}
export function eggChance(f, m, crowd) {
  const v = conditionOf(f), cond = (f.fullness ?? 1) < 0.15 ? 0.2 : v >= 0.65 ? 1 : v >= 0.45 ? 0.55 : 0.2;
  const terr = isTerritorial(f) && !territoryOk(f, m) ? 0.2 : 1;
  return Math.max(EGG_FLOOR, 0.9 * cond * (1 - 0.8 * crowd) * terr);
}
// Ready to breed, as far as the creature itself goes (wild ones too): an adult in good
// condition, and a female not resting after a clutch. Kudzoon flowers while this is true.
export function readyToBloom(c, clock) {
  if (c.isEgg || !isAdult(c) || conditionOf(c) < 0.65) return false;
  if (c.sex === "F" && (c.layAt || (c.lastClutch != null && clock - c.lastClutch < breedParams(c.species).restMs))) return false;
  return true;
}
// (Dec 22, Corban) Any condition may court now: hard times lower the chance of each egg instead
function canBreed(c, clock) {
  if (c.isEgg || c.wild || c.noBreed || !isAdult(c)) return false;
  if ((c.fullness ?? 1) < BREED_AT) return false;   // (Dec 30, Corban) only a fed creature (40% or more) pairs and courts
  if (c.sex === "F" && (c.layAt || (c.lastClutch != null && clock - c.lastClutch < breedParams(c.species).restMs))) return false;
  return true;
}

// A plain egg: every species' egg looks the same
export function makeEgg(mom, dad, col, row, clock) {
  const pick = c => (c.moves || [])[Math.floor(Math.random() * (c.moves || []).length)];
  const moves = [];
  for (const m of [pick(mom), pick(dad)]) if (m && !moves.some(x => x.id === m.id)) moves.push(m);
  return {
    id: newId(), type: "creature", isEgg: true, dietV: 1, species: mom.species, motherId: mom.id, fatherId: dad.id,
    laidBy: mom.name, laidAt: clock, known: true, genome: childGenome(mom, dad), parts: childParts(mom, dad), eggMoves: moves,
    generation: Math.max(mom.generation || 1, dad.generation || 1) + 1,
    incubation: 0, col, row, dna: mom.dna, name: null, hp: 1, fullness: 1, age: 0, maxAge: 1, level: 1,
    dcol: 0, drow: 0,
  };
}
// The egg hatches: one copy of each gene is picked to show, and the baby gets a name
export function hatchEgg(egg, names = [], parentNames = []) {
  const sp = SPECIES[egg.species] || SPECIES.ramtarug;
  const shown = {}, dna = {};
  for (const k of GENE_KEYS) { shown[k] = Math.random() < 0.5 ? 0 : 1; dna[k] = egg.genome[k][shown[k]]; }
  const moves = egg.eggMoves?.length ? egg.eggMoves : deriveMoves(dna, sp.types);
  const baby = {
    id: egg.id, type: "creature", dietV: 1, species: egg.species, name: pickName(names, parentNames, dna), sex: Math.random() < 0.5 ? "F" : "M",
    col: egg.col, row: egg.row, dna, genome: egg.genome, shown, moves, ...(egg.parts ? { parts: egg.parts } : {}),
    motherId: egg.motherId, fatherId: egg.fatherId, generation: egg.generation, bornAt: null, bond: 40, // (hatched at home: 2 hearts)
    age: 0, maxAge: sp.lifespanDays * DAY * dna.lifespan, stageId: "baby",
    fullness: 0.7, hp: 1, habitat: 1, level: 1, xp: 0, levelV: 3,
    dcol: 0, drow: 0, wanderTimer: 0, state: "wander", targetId: null, biteTimer: 0, petAt: 0,
  };
  // Species with a move list: its level-1 moves, plus the move it got from each parent (it can know more than 4)
  return hasLearnset(baby) ? initLearnset(baby, (egg.eggMoves || []).map(m => m.id)) : baby;
}
// How well the ground suits an egg: 1 develops normally, lower is slower, 0 doesn't develop
export function eggClimate(egg, cell) {
  const f = habitatFit(egg, cell);
  return f >= 0.45 ? 1 : f >= 0.25 ? 0.4 : 0;
}
// Carried eggs keep developing
export function incubateCarried(egg, ms) {
  return { ...egg, incubation: Math.min(1, egg.incubation + ms / breedParams(egg.species).incubationMs) };
}

// ─── One breeding step at home ────────────────────────────────────────────────
// Pairs form (yours or their own choice), court when close, lay a clutch in a
// spot that suits the species, and eggs incubate and hatch. `away` skips the
// need to be close (for time worked through while you were gone).
// Crowding (Corban, Dec 20): the more creatures (and eggs) per tile of homebase land, the slower pairs
// court and the smaller the clutch, the way real animals breed less when packed in. Up to 1 per 20 tiles
// nothing changes (about 38 on a new homebase's land); from there it falls off evenly to no breeding at
// 1 per 4 tiles (about 190). Clutches shrink to as little as 40% (never under 1 egg).
import { assignTerritories, territoryOk, isTerritorial } from "../sim/territory.js";
export const CROWD = { free: 1 / 20, full: 1 / 4, on: true };   // (an object so the Homebase simulator can try other values)
export function crowding(creatures, land) {
  const tiles = (land?.cells?.length || 24) * (land?.cells?.[0]?.length || 32);
  const n = creatures.filter(c => !c.dead && c.carriedBy == null).length, d = n / tiles;
  if (!CROWD.on) return 0;
  return Math.max(0, Math.min(1, (d - CROWD.free) / (CROWD.full - CROWD.free)));   // 0 = roomy, 1 = full
}
export function stepBreeding(creatures, land, ms, clock, { away = false, nest = null } = {}) {
  const events = [];
  let list = creatures.map(c => ({ ...c }));
  const crowd0 = crowding(list, land);
  // (Dec 21) territorial species are limited by ground to hold instead of by general crowding
  assignTerritories(list, land);
  // (Dec 26, Corban: crowding counts for territorial species too, on top of territory)
  const crowdOf = () => crowd0;
  const byId = new Map(list.map(c => [c.id, c]));
  const near = (a, b) => away || Math.hypot(a.col - b.col, a.row - b.row) < 3.5;
  // Unpaired adults find a partner of their own species
  for (const f of list) {
    if (f.sex !== "F" || f.mateId != null || !canBreed(f, clock)) continue;
    const m = list.filter(o => o.sex === "M" && o.species === f.species && o.mateId == null && canBreed(o, clock) && (away || Math.hypot(o.col - f.col, o.row - f.row) < 5))
      .sort((a, b) => Math.hypot(a.col - f.col, a.row - f.row) - Math.hypot(b.col - f.col, b.row - f.row))[0];
    if (m) { f.mateId = m.id; m.mateId = f.id; f.bondedBy = m.bondedBy = "self"; events.push({ type: "paired", a: f.name, b: m.name }); }
  }
  for (const f of list) {
    if (f.isEgg || f.sex !== "F") continue;
    const m = f.mateId != null ? byId.get(f.mateId) : null;
    // Courting: both ready and close together
    if (!f.layAt && m && m.mateId === f.id && canBreed(f, clock) && canBreed(m, clock) && near(f, m)) {
      f.court = (f.court || 0) + ms;
      if (f.court >= breedParams(f.species).courtMs) { f.court = 0; f.layAt = clock + breedParams(f.species).layDelayMs; f.layFather = m.id; }
    }
    // Laying: a clutch on the nearest ground that suits the species
    // (Dec 30, Corban) she lays only when fed (40% or more); a hungry one holds her clutch until she is
    if (f.layAt && clock >= f.layAt && (f.fullness ?? 1) >= BREED_AT) {
      const dad = byId.get(f.layFather) || m; f.layAt = null;
      if (!dad) continue;
      const rolls = eggRolls(f), chance = eggChance(f, dad, crowdOf(f));
      let n = 0; for (let i = 0; i < rolls; i++) if (Math.random() < chance) n++;
      if (!n) { events.push({ type: "noEggs", mother: f.name }); continue; }
      // (a Shoalclaw mother carries her eggs under her tail until they hatch: part 8, Dec 7)
      const carry = CARRIES_EGGS[f.species], spot = carry ? { col: f.col, row: f.row } : nest ? nest(f) : { col: f.col, row: f.row };
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const egg = makeEgg(f, dad, spot.col + Math.cos(a) * (carry ? 0.1 : 0.35), spot.row + Math.sin(a) * (carry ? 0.03 : 0.25), clock);
        list.push(carry ? { ...egg, carriedBy: f.id } : egg);
      }
      f.lastClutch = clock;
      f.children = (f.children || 0) + n; dad.children = (dad.children || 0) + n;
      events.push({ type: "laid", mother: f.name, n, col: spot.col, row: spot.row });
    }
  }
  // Eggs incubate on suitable ground, and hatch
  const names = list.filter(c => !c.isEgg).map(c => c.name);
  list = list.map(e => {
    if (!e.isEgg) return e;
    const cell = land?.cells[Math.floor(e.row)]?.[Math.floor(e.col)];
    const k = e.carriedBy != null && byId.has(e.carriedBy) ? 1 : eggClimate(e, cell); // (carried by its mother, it's always right)
    // On ground that doesn't suit it at all, an egg fails after three times its hatching time
    const stalled = k === 0 ? (e.stalled || 0) + ms : 0;
    if (stalled >= 3 * breedParams(e.species).incubationMs) { events.push({ type: "eggFailed", laidBy: e.laidBy, col: e.col, row: e.row }); return null; }
    const inc = Math.min(1, e.incubation + (ms / breedParams(e.species).incubationMs) * k);
    if (inc >= 1) { const parentNames = [e.motherId, e.fatherId].map(id => list.find(o => o && o.id === id)?.name);
      const baby = hatchEgg({ ...e, incubation: 1 }, names, parentNames); names.push(baby.name); events.push({ type: "hatched", name: baby.name, col: e.col, row: e.row, species: e.species }); return baby; }
    return { ...e, incubation: inc, stalled };
  }).filter(Boolean);
  return { creatures: list, events };
}

// Where a mother lays: the nearest open patch that suits her species, sheltered cover first
export function nestFinder(land) {
  return f => {
    if (!land) return { col: f.col, row: f.row };
    let best = null, bs = -1;
    const c0 = Math.floor(f.col), r0 = Math.floor(f.row);
    const R = f.species === "shoalclaw" ? 8 : 4;
    for (let r = r0 - R; r <= r0 + R; r++) for (let c = c0 - R; c <= c0 + R; c++) {
      const cell = land.cells[r]?.[c];
      if (!cell || cell.water || cell.edge || cell.mother || cell.veg >= 3) continue;
      // (Dec 26, Corban) a Shoalclaw lays in a burrow at the water's edge: land next to water
      if (f.species === "shoalclaw" && ![[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => land.cells[r + dy]?.[c + dx]?.water)) continue;
      const fit = habitatFit(f, cell); if (fit < 0.45 && f.species !== "shoalclaw") continue;
      const score = fit + (cell.veg === 2 ? 0.3 : 0) - Math.hypot(c + 0.5 - f.col, r + 0.5 - f.row) * 0.05;
      if (score > bs) { bs = score; best = { col: c + 0.5, row: r + 0.5 }; }
    }
    return best || { col: f.col, row: f.row };
  };
}
