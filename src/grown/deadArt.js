// ─── Dead trees in the grown land (Dec 19) ────────────────────────────────────
// Standing dead trees (snags) and fallen ones (logs) are drawn by the tree decay (decay.js) from the tree's own
// grown skeleton, so each decays from its own shape. Their drawings change once a year; a few are redrawn each
// frame at most (the rest show last year's until their turn), so growing the land fast never stalls.
import { drawDecay } from "./decay.js";

const cache = new Map();
const logTree = lg => { const H = lg.H ?? Math.round(lg.len / 0.92); return { sp: lg.sp, seed: lg.seed, H, R: lg.R ?? lg.cr ?? 20, base: lg.base ?? Math.round((lg.cb ?? 0.4) * H), lean: lg.lean || 0, age: lg.tage ?? 120 }; };
function get(k, id, budget, make) {
  const old = cache.get(id);
  if (old && (old.k === k || budget.n <= 0)) return old;
  budget.n--; const a = { ...make(), k }; cache.set(id, a); return a;
}
// a standing dead tree t (t.dead: years dead)
export const snagArt = (t, budget) => get("s" + t.dead, "t" + t.id, budget, () => drawDecay(t, { dead: t.dead, fell: null, ang: 0 }));
// a fallen tree
export function logArt(lg, budget) {
  const fellAt = lg.fellAt ?? 10, hung = lg.hang && lg.age < lg.hang.years;
  return get("l" + lg.age + (hung ? "h" : "") + (lg.rest ? "r" + lg.rest.h : ""), "l" + lg.id, budget,
    () => drawDecay(logTree(lg), { dead: fellAt + lg.age, fell: fellAt, ang: lg.ang, roots: lg.roots, leafy: lg.leafy, life: lg.life, hang: lg.hang, rest: lg.rest }));
}
export function forgetDead(keep) { if (cache.size > 300) for (const id of cache.keys()) if (!keep.has(id)) cache.delete(id); }
export function resetDeadArt() { cache.clear(); }
