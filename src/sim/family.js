import { chasedGoal } from "./territory.js";
import { GUARDS as HERD_GUARDS } from "./hunting.js";
import { newId } from "../engine/ids.js";
import { lifeStage, SPECIES } from "../creatures/species.jsx";
import { HUNGRY_AT } from "../creatures/resident.js";

// ─── Family and groups (Behavior part 8, decided Dec 7) ───────────────────────
// At home:
// - Babies stay within about 3 tiles of their mother (their father if she isn't home) and
//   follow when she walks. Adolescents roam further but drift back when they get more than
//   7 tiles off. Grown ones go their own way: they settle away from their parents (likes.js).
// - Carried young: Possumbra babies ride on their mother's back the whole baby stage (like
//   possums); Shoalclaw babies cling under their mother for the first half of it (like
//   crayfish). A rider moves with her, sleeps when she sleeps, and eats when she eats; a
//   rider that gets quite hungry climbs off to find food and climbs back on when it's next to her.
// - Eggs: Scuffinch parents take turns (2 hours each) sitting by their eggs; a Duskhowl
//   mother stays by hers; a Shoalclaw mother carries hers under her tail. Clattershell,
//   Flintback and the rest leave their eggs. An egg with a parent next to it is safe from
//   egg raiders (Possumbra).
// - Feeding: Scuffinch and Duskhowl parents bring food to their hungry babies, and a Duskhowl
//   father brings food to the mother while she sits by the eggs. The food comes out of the
//   parent's own meals (it gives 0.3 of a full bar and goes hungry by that much). Their
//   babies wait to be fed rather than look for food, unless they're getting weak.
// Group displays (one starts, the rest join) are in habits.js and render.js.
export const RIDES = { possumbra: 1, shoalclaw: 0.5 };          // share of the baby stage it rides
export const GUARDS = { scuffinch: "both", duskhowl: "mother" };
export const CARRIES_EGGS = {};   // (Dec 26, Corban: Shoalclaw now leave their eggs in a burrow at the water's edge; was { shoalclaw: true })
export const FEEDS = { scuffinch: true, duskhowl: true };
const TURN_MS = 2 * 3600000, GIVE = 0.3, WAIT_FED = 0.2;

const isYoung = c => { const s = lifeStage(c).id; return s === "baby" || s === "adolescent"; };
const onGround = c => c && !c.air && !c.perch;
export const parentOf = (c, byId) => {
  const m = c.motherId != null ? byId.get(c.motherId) : null;
  if (m && !m.isEgg && !m.diedOf) return m;
  const f = c.fatherId != null ? byId.get(c.fatherId) : null;
  if (f && !f.isEgg && !f.diedOf) return f;
  const o = c.fosterId != null ? byId.get(c.fosterId) : null;   // (Dec 26: an orphan's foster parent)
  return o && !o.isEgg && !o.diedOf ? o : null;
};
// Share of the way through its baby stage (0..1), or null once it's past it
function babyShare(c) {
  const ends = SPECIES[c.species]?.stageEnds || [0.15, 0.35, 0.8];
  const f = (c.age || 0) / (c.maxAge || 1);
  return f < ends[0] ? f / ends[0] : null;
}
// The mother it's riding on now (or would climb onto), or null
export function rideMother(c, byId) {
  const k = RIDES[c.species]; if (!k || c.isEgg) return null;
  const b = babyShare(c); if (b == null || b >= k) return null;
  let m = c.motherId != null ? byId.get(c.motherId) : null;
  if ((!m || m.isEgg || m.diedOf) && c.fosterId != null) m = byId.get(c.fosterId);   // (an orphan rides its foster mother)
  if (!m || m.isEgg || m.diedOf || !onGround(m)) return null;
  if (c.riding === m.id) return (c.fullness ?? 1) < 0.3 ? null : m;      // hungry: climbs off to eat
  return (c.fullness ?? 1) >= HUNGRY_AT && Math.hypot(m.col - c.col, m.row - c.row) < 1 ? m : null; // climbs back on
}
// Its eggs still to hatch at home (that it was a parent of)
const eggsOf = (c, all) => all.filter(e => e.isEgg && (e.motherId === c.id || e.fatherId === c.id));
// Is it this one's turn to sit by its eggs? (returns where they are, or null)
export function guardSpot(c, all, byId, clock) {
  const how = GUARDS[c.species]; if (!how || c.isEgg || isYoung(c)) return null;
  if (how === "mother" && c.sex !== "F") return null;
  const eggs = eggsOf(c, all).filter(e => !e.carriedBy); if (!eggs.length) return null;
  // (Dec 29 fix, Corban: a hungry Scuffinch stood in one place) a hungry parent leaves its eggs to feed and comes
  // back once it's fed; a Duskhowl mother waits for her mate to bring food if he's around
  if ((c.fullness ?? 1) < HUNGRY_AT && !(c.species === "duskhowl" && c.mateId != null && byId.get(c.mateId) && !byId.get(c.mateId).diedOf)) return null;
  if (how === "both") {
    const mate = c.mateId != null ? byId.get(c.mateId) : null;
    const mateHere = mate && !mate.isEgg && eggs.some(e => e.motherId === mate.id || e.fatherId === mate.id);
    if (mateHere && Math.floor(clock / TURN_MS) % 2 !== (c.sex === "F" ? 0 : 1)) return null; // the other one's turn
  }
  const col = eggs.reduce((a, e) => a + e.col, 0) / eggs.length, row = eggs.reduce((a, e) => a + e.row, 0) / eggs.length;
  return { col, row };
}
// Babies (and a Duskhowl sitting on eggs) that wait to be fed instead of looking for food
export function waitsToBeFed(c, all, byId, clock) {
  if (c.isEgg || (c.fullness ?? 1) < WAIT_FED) return false;
  if (lifeStage(c).id === "baby" && FEEDS[c.species]) {
    const p = [c.motherId, c.fatherId, c.fosterId].map(id => byId.get(id)).find(p => p && !p.isEgg && !p.diedOf && !isYoung(p));
    return !!p;
  }
  if (c.species === "duskhowl" && guardSpot(c, all, byId, clock)) {
    const mate = c.mateId != null ? byId.get(c.mateId) : null;
    return !!(mate && !mate.isEgg && !mate.diedOf);
  }
  return false;
}
// Where family pulls it while it's idling (at home): { col, row, why } or null
// (Dec 21, stage 15) Herds and territory: grown Ramtarug, Possumbra and Duskhowl hurry to a young one
// of their kind that a hunter is stalking; grown Ramtarug drift back to the herd when more than 6
// tiles from it; and a rival on someone else's territory moves off it (territory.js).
const herdCache = new WeakMap();
function herdOf(all, species) {
  let m = herdCache.get(all); if (!m) { m = {}; herdCache.set(all, m); }
  if (!m[species]) {
    let sc = 0, sr = 0, n = 0; const stalked = new Set();
    for (const o of all) {
      if (o.stalk) stalked.add(o.stalk.id);
      if (o.species === species && !o.isEgg && ["adult", "elder"].includes(lifeStage(o).id)) { sc += o.col; sr += o.row; n++; }
    }
    m[species] = { col: n ? sc / n : 0, row: n ? sr / n : 0, n, stalked };
  }
  return m[species];
}
export function familyGoal(c, all, byId, clock) {
  if (c.isEgg || c.riding != null) return null;
  const grownUp = ["adult", "elder"].includes(lifeStage(c).id);
  const chased = chasedGoal(c, all); if (chased) return chased;
  if (grownUp && HERD_GUARDS.has(c.species)) {
    const h = herdOf(all, c.species);
    if (h.stalked.size) for (const o of all) if (h.stalked.has(o.id) && o.species === c.species && ["baby", "adolescent"].includes(lifeStage(o).id) && Math.hypot(o.col - c.col, o.row - c.row) < 8)
      return Math.hypot(o.col - c.col, o.row - c.row) > 1.2 ? { col: o.col, row: o.row, why: "defend", far: true } : null;
    if (c.species === "ramtarug" && h.n > 2 && (c.fullness ?? 1) > 0.4) {
      const d = Math.hypot(h.col - c.col, h.row - c.row);
      if (d > 6) return { col: h.col, row: h.row, why: "herd", far: d > 9 };
    }
  }
  // Bringing food to someone
  if (c.bring != null) { const d = byId.get(c.bring); if (d) return { col: d.col, row: d.row, why: "bring" }; }
  const g = guardSpot(c, all, byId, clock); if (g) return { ...g, why: "guard" };
  const st = lifeStage(c).id;
  if (st !== "baby" && st !== "adolescent") return null;
  const p = parentOf(c, byId); if (!p || !onGround(p)) return null;
  const d = Math.hypot(p.col - c.col, p.row - c.row);
  if (st === "baby") return d > 2.5 || c.state === "wander" ? { col: p.col, row: p.row, why: "follow", far: d > 2.5 } : null;
  return d > 7 ? { col: p.col, row: p.row, why: "drift", far: true } : null;
}

// After everyone has moved this step: riders sit on their mothers, carried eggs go with
// theirs, riders share their mother's meals, and parents hand over food they've brought.
export function familyStep(creatures, before, clock, tick, floats) {
  const byId = new Map(creatures.map(c => [c.id, c]));
  const prev = new Map(before.map(c => [c.id, c]));
  const changed = new Map(), cur = c => changed.get(c.id) || c;
  for (const c0 of creatures) {
    const c = cur(c0);
    // Riding on its mother's back (or under her, for a Shoalclaw)
    if (c.riding != null) {
      const m = byId.get(c.riding);
      if (!m) { changed.set(c.id, { ...c, riding: null }); continue; }
      const was = prev.get(m.id), gain = was ? m.fullness - was.fullness : 0;
      const i = creatures.filter(o => o.riding === m.id).findIndex(o => o.id === c.id);
      changed.set(c.id, { ...c, col: m.col + (i - 1) * 0.08, row: m.row + 0.01 * (i + 1), dcol: m.dcol, drow: m.drow, asleep: !!m.asleep, shelter: null, shelterPath: null, burrowed: !!m.burrowed,
        fullness: gain > 0.05 ? Math.min(1, c.fullness + gain) : c.fullness });
      continue;
    }
    // A carried egg stays with the mother carrying it (dropped where she was if she's gone)
    if (c.isEgg && c.carriedBy != null) {
      const m = byId.get(c.carriedBy);
      if (!m || m.isEgg) { changed.set(c.id, { ...c, carriedBy: null }); continue; }
      const sibs = creatures.filter(o => o.isEgg && o.carriedBy === m.id), i = sibs.findIndex(o => o.id === c.id), n = sibs.length;
      const a = (i / Math.max(1, n)) * Math.PI;
      changed.set(c.id, { ...c, col: m.col + Math.cos(a) * 0.12, row: m.row + 0.04 + Math.sin(a) * 0.03 });
      continue;
    }
    // Feeding: a fed parent takes food to a hungry baby (or a Duskhowl to its mate on the eggs)
    if (!FEEDS[c.species] || c.isEgg || isYoung(c) || c.asleep) continue;
    if (c.bring != null) {
      const d = cur(byId.get(c.bring) || {});
      if (!d.id || d.isEgg || (d.fullness ?? 1) >= 0.9 || c.fullness < 0.45) { changed.set(c.id, { ...c, bring: null }); continue; }
      if (Math.hypot(d.col - c.col, d.row - c.row) < 1.7 && onGround(c)) {
        const give = Math.min(GIVE, 1 - d.fullness);
        changed.set(d.id, { ...d, fullness: d.fullness + give, starving: 0 });
        changed.set(c.id, { ...c, bring: null, fullness: c.fullness - give });
        floats.push({ id: newId(), col: d.col, row: d.row - 0.5, text: `${c.name} brings food to ${d.name}`, color: "#d9f99d", tick });
      }
      continue;
    }
    if ((tick + (Number(c.id) || 0)) % 20 !== 0 || c.fullness < 0.6 || c.state !== "wander") continue;
    const kids = creatures.filter(o => !o.isEgg && o.riding == null && (o.fullness ?? 1) < HUNGRY_AT && (
      ((o.motherId === c.id || o.fatherId === c.id || o.fosterId === c.id) && lifeStage(o).id === "baby")
      // (Dec 26, Corban) the pack brings food to hungry adolescent Duskhowl too, any of them within 12 tiles
      || (c.species === "duskhowl" && o.species === "duskhowl" && lifeStage(o).id === "adolescent" && Math.hypot(o.col - c.col, o.row - c.row) < 12)));
    const mate = c.mateId != null ? byId.get(c.mateId) : null;
    if (c.species === "duskhowl" && mate && !mate.isEgg && (mate.fullness ?? 1) < HUNGRY_AT && guardSpot(mate, creatures, byId, clock)) kids.push(mate);
    const d = kids.sort((a, b) => a.fullness - b.fullness)[0];
    if (d) changed.set(c.id, { ...c, bring: d.id });
  }
  return changed.size ? creatures.map(c => changed.get(c.id) || c) : creatures;
}

// Is an egg safe from raiders? (carried, or a parent right next to it)
export function eggGuarded(egg, creatures) { return !!eggGuardOf(egg, creatures); }
// (Dec 26, Corban) Who stands guard over an egg: a parent within 2 tiles, or for Ramtarug any grown one of
// the herd within 4. A guard doesn't make it safe: a raider has to beat it first (see predation)
export function eggGuardOf(egg, creatures) {
  if (egg.carriedBy != null) return creatures.find(o => o.id === egg.carriedBy) || null;
  let best = null, bs = 0;
  for (const o of creatures) {
    if (o.isEgg || o.air || o.perch || o.diedOf || isYoung(o) || (o.hp ?? 1) < 0.2) continue;
    const d = Math.hypot(o.col - egg.col, o.row - egg.row);
    const ok = ((o.id === egg.motherId || o.id === egg.fatherId) && d < 2) || (egg.species === "ramtarug" && o.species === "ramtarug" && d < 4);
    if (ok && (o.hp ?? 1) > bs) { bs = o.hp ?? 1; best = o; }
  }
  return best;
}
// (Dec 26, Corban) Orphans: a baby Ramtarug, Duskhowl or Possumbra whose parents are both gone is taken in
// by a grown one of its kind (a female first, the nearest). Returns [creatures, texts]
export const ADOPTS = new Set(["ramtarug", "duskhowl", "possumbra"]);
export function adoptOrphans(creatures) {
  const byId = new Map(creatures.map(c => [c.id, c])), alive = id => { const o = id != null ? byId.get(id) : null; return o && !o.isEgg && !o.diedOf ? o : null; };
  let changed = null; const texts = [];
  for (const c of creatures) {
    if (!ADOPTS.has(c.species) || c.isEgg || c.diedOf || lifeStage(c).id !== "baby") continue;
    if (alive(c.motherId) || alive(c.fatherId) || alive(c.fosterId)) continue;
    let best = null, bs = Infinity;
    for (const o of creatures) {
      if (o.species !== c.species || o.isEgg || o.diedOf || isYoung(o)) continue;
      const s = Math.hypot(o.col - c.col, o.row - c.row) + (o.sex === "F" ? 0 : 20);
      if (s < bs) { bs = s; best = o; }
    }
    if (!best) continue;
    (changed ||= new Map()).set(c.id, { ...c, fosterId: best.id, riding: null });
    texts.push({ c, by: best, text: `${best.name} took in ${c.name}, an orphan` });
  }
  return [changed ? creatures.map(c => changed.get(c.id) || c) : creatures, texts];
}
