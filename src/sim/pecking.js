// ─── Who eats first (Dec 28, Corban) ─────────────────────────────────────────
// At any food, a clearly bigger eater, or a hunter, chases off smaller ones that come within about
// 2 tiles: no fight and no experience; the smaller one leaves that food alone for about half an hour.
// A smaller one never attacks a much bigger one over food. Creatures of about the same size still
// use the food-fight rules. A carcass feeds up to 4 at once from around its edge. A scavenger chased
// off a carcass with plenty left waits about 3 tiles off and moves in when the big ones have gone.
import { bodyRadius } from "./movement.js";
import { isHunter } from "./hunting.js";
import { isFriend } from "./together.js";

export const CHASE_R = 2.5;            // how close it lets a smaller one come
export const CHASE_MS = 30 * 60000;    // how long the chased one leaves that food alone
export const REMAINS_EATERS = 4;       // mouths a carcass has room for
export const WAIT_R = 3;               // where a chased scavenger waits

const family = (a, b) => a.motherId === b.id || b.motherId === a.id || a.fosterId === b.id || b.fosterId === a.id
  || (a.motherId != null && a.motherId === b.motherId);
// Does `a` chase `b` off food?
export function outranks(a, b) {
  if (!a || !b || a.id === b.id || isFriend(a, b) || family(a, b)) return false;
  const ra = bodyRadius(a), rb = bodyRadius(b);
  if (ra >= rb * 1.4) return true;
  return isHunter(a) && !isHunter(b) && ra >= rb * 0.9;
}
// The order a crowd gets at food: hunters, then by size
export const rankOrder = (x, y) => (isHunter(y) ? 1 : 0) - (isHunter(x) ? 1 : 0) || bodyRadius(y) - bodyRadius(x);

const MINUTE = 60000;
// Runs at home every moment, before the food fights. `plants` includes remains (_remains).
export function chaseOffs(creatures, plants, clock, tick, floats, newId) {
  const eating = new Map();
  for (const c of creatures) if (!c.isEgg && c.state === "eat" && c.targetId != null) (eating.get(c.targetId) || eating.set(c.targetId, []).get(c.targetId)).push(c);
  const changed = new Map(), cur = c => changed.get(c.id) || c;
  const sendOff = (c, food, by) => {
    const wait = food._remains && food.energy > 0.3;
    const d = Math.hypot(c.col - food.col, c.row - food.row) || 1;
    const spot = wait ? { col: Math.floor(food.col + (c.col - food.col) / d * WAIT_R), row: Math.floor(food.row + (c.row - food.row) / d * WAIT_R) } : c.spot;
    const backOffs = { ...(c.backOffs || {}), [food.id]: clock + CHASE_MS };
    changed.set(c.id, { ...c, state: "wander", targetId: null, path: null, wanderTimer: 20, biteTimer: 0, backOffs,
      waitFor: wait ? { id: food.id, until: clock + CHASE_MS } : null, spot, spotPath: null, chasedAt: by ? clock : c.chasedAt });
    if (by && !((c.chasedAt ?? -Infinity) > clock - 2 * MINUTE)) floats.push({ id: newId(), col: by.col, row: by.row - 0.6, text: `${by.name} chases off ${c.name}`, color: "#fdba74", tick });
  };
  for (const c0 of creatures) {
    if (c0.isEgg || c0.diedOf || c0.air || c0.perch || (c0.state !== "seek" && c0.state !== "eat") || c0.targetId == null) continue;
    const c = cur(c0), list = (eating.get(c.targetId) || []).filter(e => e.id !== c.id && !changed.has(e.id));
    if (!list.length) continue;
    const food = plants.find(p => p.id === c.targetId); if (!food) continue;
    if (Math.hypot(c.col - food.col, c.row - food.row) > CHASE_R) continue;
    const boss = list.find(e => outranks(e, c));
    if (boss) { sendOff(c, food, boss); continue; }
    // A carcass has room for 4: a fifth arriving waits its turn (the smallest gives way)
    if (food._remains && c.state === "eat") {
      const at = [c, ...list].sort(rankOrder);
      if (at.length > REMAINS_EATERS && at.indexOf(c) >= REMAINS_EATERS) sendOff(c, food, null);
    }
  }
  // Waiting scavengers move back in once nothing bigger is eating there and there's room
  if (tick % 20 === 0) for (const c0 of creatures) {
    const c = cur(c0), w = c.waitFor; if (!w) continue;
    const food = plants.find(p => p.id === w.id);
    if (!food || food.energy < 0.1 || w.until <= clock) { changed.set(c.id, { ...c, waitFor: null }); continue; }
    const list = (eating.get(w.id) || []).filter(e => !changed.has(e.id) || changed.get(e.id).state === "eat");
    if (list.some(e => outranks(e, c)) || list.length >= REMAINS_EATERS) continue;
    const backOffs = { ...(c.backOffs || {}) }; delete backOffs[w.id];
    changed.set(c.id, { ...c, waitFor: null, backOffs, backOff: c.backOff?.id === w.id ? null : c.backOff, spot: null, spotPath: null });
  }
  return changed.size ? creatures.map(c => changed.get(c.id) || c) : creatures;
}
