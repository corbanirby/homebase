import { isPassable, treeStands } from "../world/tiles.js";
import { lifeStage } from "../creatures/species.jsx";
import { HUNGRY_AT } from "../creatures/resident.js";

// ─── Birds: flying, perching and roosting in trees (decided Dec 6) ───────────
// Built for the Scuffinch (a brown thrasher). Like the real bird it lives mostly on the
// ground, but:
// - By day, now and then (all year round), it flies up to the top of a tree near it and
//   perches out on the canopy for a few minutes, then comes back down.
// - At dusk it flies to a tree near it and roosts tucked into the leaves until morning
//   (no tree near: it stays on the ground).
// - A walk of more than 6 tiles (back to its spot, or to food) becomes a short, low flight.
// - Hungry by day, it comes straight down to eat.
// - At home, Act on a perched bird calls it down beside you (it stays down a couple of minutes).
// Adolescents, adults and elders all fly the same; babies stay on the ground.
// While flying it uses its flight drawings (wings up / wings down); perched, its standing ones.
//
// ─── Thrummet in the trees (Behavior part 4, decided Dec 7) ──────────────────
// Grown Thrummet (a dog-day cicada) live up in the trees, the other way round from the
// Scuffinch: it clings to a tree's trunk for 10–30 minutes, then flies to another tree near
// it; it only comes down to eat (and goes back up 1–3 minutes later), and spends the night
// asleep on its trunk. Perched by day it drones now and then (drawn as little sound waves).
// Flying it flaps its two flight drawings fast (every step, not every 4).
const MIN = 60000;
export const FLIERS = {
  scuffinch: { stages: ["adolescent", "adult", "elder"], up: "top", night: "roost", every: [20 * MIN, 60 * MIN], stay: [3 * MIN, 10 * MIN], range: 8, hop: false, flap: 4 },
  thrummet: { stages: ["adult", "elder"], up: "trunk", night: "trunk", every: [1 * MIN, 3 * MIN], stay: [10 * MIN, 30 * MIN], range: 10, hop: true, flap: 1 },
};
export const PERCH_STAGES = Object.fromEntries(Object.entries(FLIERS).map(([k, v]) => [k, v.stages]));
export const perchBird = c => !c.isEgg && !!PERCH_STAGES[c.species]?.includes(lifeStage(c).id);
const cfgOf = c => FLIERS[c.species] || FLIERS.scuffinch;

const FLY_SPEED = 0.16;           // tiles a tick in the air (about 3 tiles a second)
const LONG_WALK = 6;              // further than this on foot, it flies
const ROOST_RANGE = 12;
const isTree = t => t === "tree" || t === "pine";
const rnd = ([a, b]) => a + Math.random() * (b - a);

// Standing trees (the ones drawn) within R tiles, nearest first
export function treesNear(map, col, row, R) {
  const out = [], c0 = Math.floor(col), r0 = Math.floor(row);
  for (let r = r0 - R; r <= r0 + R; r++) for (let c = c0 - R; c <= c0 + R; c++) {
    if (!isTree(map[r]?.[c]) || !treeStands(map, c, r)) continue;
    const d = Math.hypot(c + 0.5 - col, r + 0.9 - row); if (d <= R) out.push({ c, r, d });
  }
  return out.sort((a, b) => a.d - b.d);
}
// A spot on open ground next to a tree to land on (nearest to where it's heading)
function groundBy(map, c, r, toward) {
  let best = null, bd = Infinity;
  for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
    const x = c + dc + 0.5, y = r + dr + 0.5;
    if ((dc || dr) && isPassable(map, x, y)) { const d = Math.hypot(x - toward.col, y - toward.row) + Math.hypot(dc, dr) * 0.8; if (d < bd) { bd = d; best = { col: x, row: y }; } }
  }
  return best;
}
// A flight from where it is (on the ground, or a perch) to a spot on the ground or a perch.
// fp/tp: the perch it leaves or lands on; the drawing works out how high that is.
function flight(c, to, tp = null) {
  const d = Math.hypot(to.col - c.col, to.row - c.row);
  const dur = Math.max(12, Math.round(d / FLY_SPEED + (c.perch ? 8 : 0) + (tp ? 8 : 0)));
  return { fc: c.col, fr: c.row, fp: c.perch || null, tc: to.col, tr: to.row, tp, t: 0, dur };
}
const perchOn = (t, kind) => ({ c: t.c, r: t.r, kind, s: Math.random() });

// One step for a bird. Returns null to let it walk about as usual, or the fields to change
// (with handled: true when the bird's own movement replaces walking this step).
// e: { map, clock, tick, day (0 dark … 1 full day), player, goal ({col,row} it's walking to, or null), home }
export function birdStep(c, e) {
  // In the air: on along its way (the drawing lifts it off the ground)
  if (c.air) {
    const a = c.air, t = Math.min(1, a.t + 1 / a.dur);
    const dcol = (a.tc - a.fc) / a.dur, drow = (a.tr - a.fr) / a.dur;
    if (t >= 1) {
      if (a.tp) return { handled: true, out: { col: a.tc, row: a.tr, air: null, perch: { ...a.tp, at: e.clock, until: a.tp.kind === "roost" ? null : e.clock + rnd(cfgOf(c).stay) }, dcol: dcol * 0.01, drow: drow * 0.01 } };
      return { handled: true, out: { col: a.tc, row: a.tr, air: null, perch: null, dcol: 0, drow: 0, wanderTimer: 30, path: null } };
    }
    return { handled: true, out: { col: a.fc + (a.tc - a.fc) * t, row: a.fr + (a.tr - a.fr) * t, dcol, drow, air: { ...a, t } } };
  }
  const night = e.day < 0.6;
  // Perched: stay until it's time to come down
  const cfg = cfgOf(c);
  if (c.perch) {
    const p = c.perch, stands = isTree(e.map[p.r]?.[p.c]) && treeStands(e.map, p.c, p.r);
    const hungry = !night && c.fullness < HUNGRY_AT;
    // (a Thrummet stays on its trunk all night; a Scuffinch tucked in to roost stays till morning)
    const leave = !stands || c.callDown || hungry || (p.kind === "roost" || (night && cfg.night === p.kind) ? !night : e.clock >= (p.until ?? 0));
    if (!leave) return { handled: true, out: { dcol: 0, drow: 0 } };
    // A tree-dweller moves on to another tree rather than coming down (unless it's hungry or called)
    if (cfg.hop && stands && !hungry && !c.callDown && !night) {
      const ts = treesNear(e.map, c.col, c.row, cfg.range).filter(t => t.c !== p.c || t.r !== p.r);
      if (ts.length) { const t = ts[Math.floor(Math.random() * Math.min(4, ts.length))]; return { handled: true, out: { air: flight(c, { col: t.c + 0.5, row: t.r + 0.95 }, perchOn(t, cfg.up)), perch: null } }; }
    }
    const toward = c.callDown && e.player ? e.player : e.goal || { col: p.c + 0.5, row: p.r + 2 };
    let land = c.callDown && e.player ? nearPlayer(e.map, e.player) : null;
    land = land || groundBy(e.map, p.c, p.r, toward) || { col: p.c + 0.5, row: p.r + 1.5 };
    return { handled: true, out: { air: flight(c, land), perch: null, callDown: false, nextPerch: e.clock + rnd(cfg.every), ...(c.callDown ? { stayUntil: e.clock + 2 * MIN } : {}) } };
  }
  // On the ground. Dusk: off to roost in a tree near it (looked for now and then, not every step)
  if (night && (e.tick + (Number(c.id) || 0)) % 40 === 0) {
    const t = treesNear(e.map, c.col, c.row, ROOST_RANGE)[0];
    if (t) return { handled: true, out: { air: flight(c, { col: t.c + 0.5, row: t.r + 0.95 }, perchOn(t, cfg.night)), path: null } };
  }
  if (night) return null;
  // (called down to you: it stays on the ground with you a couple of minutes)
  if ((c.stayUntil ?? 0) > e.clock) return null;
  // By day, now and then: up to the top of a tree near it for a few minutes
  if (c.nextPerch == null) return { handled: false, out: { nextPerch: e.clock + (cfg.hop ? rnd(cfg.every) : rnd([2 * MIN, 20 * MIN])) } };
  if (e.clock >= c.nextPerch && c.fullness >= HUNGRY_AT) {
    const ts = treesNear(e.map, c.col, c.row, cfg.range);
    if (ts.length) { const t = ts[Math.floor(Math.random() * Math.min(4, ts.length))]; return { handled: true, out: { air: flight(c, { col: t.c + 0.5, row: t.r + 0.95 }, perchOn(t, cfg.up)), nextPerch: e.clock + rnd(cfg.every), path: null } }; }
    return { handled: false, out: { nextPerch: e.clock + rnd(cfg.every) } };
  }
  // A long way to walk: fly it instead, low and short
  if (e.goal && Math.hypot(e.goal.col - c.col, e.goal.row - c.row) > LONG_WALK) {
    const to = isPassable(e.map, e.goal.col, e.goal.row) ? e.goal : nearSpot(e.map, e.goal);
    if (to) return { handled: true, out: { air: flight(c, to), path: null } };
  }
  return null;
}
function nearSpot(map, p) {
  for (let R = 1; R <= 2; R++) for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
    const x = Math.floor(p.col) + dc + 0.5, y = Math.floor(p.row) + dr + 0.5; if (isPassable(map, x, y)) return { col: x, row: y };
  }
  return null;
}
function nearPlayer(map, pl) {
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = pl.col + dc * 0.9, y = pl.row + dr * 0.9; if (isPassable(map, x, y)) return { col: x, row: y };
  }
  return null;
}
// How far up its flight is, 0 to 1 of the way, for the drawing
export const airT = c => c.air ? c.air.t : null;

// ─── Wild birds and you (decided Dec 6) ──────────────────────────────────────
// When you come within 4 tiles of a wild Scuffinch (or grown Thrummet, the same way, Dec 7) on the ground, it decides once, by its temper:
// - Timid: flies off to a tree 3–10 tiles away (away from you) and perches.
// - Middling: half the time hides in cover (a rustle, as other creatures do), otherwise flies to a tree.
// - Aggressive: flies up into a tree near you, then a moment later dives at you from there;
//   the dive starts the battle (no extra advantage).
// A perched or roosting wild bird flies on to another tree when you come within 3 tiles of
// it; it's out of reach up there (you catch Scuffinch on the ground, or after a dive).
// No tree for it: it falls back on running, hiding or charging on foot.
const DIVE_WAIT = 1500;
function treeAway(map, c, pl, lo, hi) {
  const ts = treesNear(map, c.col, c.row, hi).filter(t => t.d >= lo && Math.hypot(t.c + 0.5 - pl.col, t.r + 0.9 - pl.row) > Math.hypot(c.col - pl.col, c.row - pl.row));
  return ts.length ? ts[Math.floor(Math.random() * Math.min(3, ts.length))] : null;
}
// Returns null (walk/run/hide as usual, with any mood it set in .mood) or
// { out, handled, float?, event? }
export function wildBirdStep(c, e) {
  const pl = e.player, d = Math.hypot(pl.col - c.col, pl.row - c.row);
  if (c.air) {
    const r = birdStep(c, e);
    // A dive ends at you: the battle starts (if you stepped aside, it carries on at you on foot)
    if (c.mood === "dive" && !r.out.air && !r.out.perch) return { handled: true, out: { ...r.out, mood: "charge" }, event: Math.hypot(pl.col - r.out.col, pl.row - r.out.row) < 1.6 ? "dive" : null };
    return r;
  }
  if (c.perch) {
    if (c.mood === "dive") {
      if (c.diveAt == null) return { handled: true, out: { dcol: 0, drow: 0, diveAt: e.clock + DIVE_WAIT } };
      if (e.clock < c.diveAt) return { handled: true, out: { dcol: 0, drow: 0 } };
      return { handled: true, out: { air: flight(c, { col: pl.col, row: pl.row }), perch: null, diveAt: null } };
    }
    if (d < 3) {
      const t = treeAway(e.map, c, pl, 3, 10);
      if (t) return { handled: true, out: { air: flight(c, { col: t.c + 0.5, row: t.r + 0.95 }, perchOn(t, cfgOf(c).up)), perch: null } };
    }
    return birdStep(c, e);
  }
  if (!c.mood && d < 4) {
    const ag = c.dna.aggression;
    const mood = ag > 0.7 ? "dive" : ag < 0.35 || Math.random() < 0.5 ? "flee" : "hide";
    if (mood === "hide") return { handled: false, out: { mood }, float: "…" };
    const t = mood === "dive" ? treesNear(e.map, c.col, c.row, 5)[0] : treeAway(e.map, c, pl, 3, 10);
    if (!t) return { handled: false, out: { mood: mood === "dive" ? "charge" : "flee" }, float: mood === "dive" ? "!" : "?!" };
    return { handled: true, out: { air: flight(c, { col: t.c + 0.5, row: t.r + 0.95 }, perchOn(t, cfgOf(c).up)), mood: mood === "dive" ? "dive" : "wary" }, float: mood === "dive" ? "!" : "?!" };
  }
  if (c.mood && c.mood !== "wary") return null;
  return birdStep(c, e);
}
