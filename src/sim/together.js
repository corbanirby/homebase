// ─── Living together (stage 15, step 6; decided with Corban Dec 26) ─────────────────────────────
// Friends and rivals between particular creatures, play among the young, a Ramtarug herd's lookout
// at night, and Scuffinch sounding the alarm at a hunter. (Partner species, Scuffinch at grazing
// Ramtarug and worms where a Clattershell dug, live in home.js and critters.js.)
import { lifeStage } from "../creatures/species.jsx";
import { addXp, winXp } from "../creatures/leveling.js";
import { levelUpMoves } from "../battle/moves.js";
import { PREY } from "./hunting.js";
import { BOND_MAX, heartsOf } from "../creatures/bond.js";

export const FRIEND_AT = 8, RIVAL_AT = -6, TIE_CAP = 12;
const TIES_KEPT = 10;
const young = c => { const s = lifeStage(c).id; return s === "baby" || s === "adolescent"; };
const grounded = c => !c.isEgg && !c.diedOf && !c.air && !c.perch && c.riding == null && !c.pupaCell;
// Predator and prey don't become friends (or rivals: the one just eats the other)
const eats = (a, b) => !!PREY[a.species]?.prey?.[b.species];
export const tieOf = (a, b) => a?.ties?.[b?.id] ?? 0;
export const isFriend = (a, b) => tieOf(a, b) >= FRIEND_AT;
export const isRival = (a, b) => tieOf(a, b) <= RIVAL_AT;

// Add to a creature's tie with another (kept to its strongest few)
export function addTie(c, otherId, n) {
  const t = { ...(c.ties || {}) };
  t[otherId] = Math.max(-TIE_CAP, Math.min(TIE_CAP, (t[otherId] || 0) + n));
  const keys = Object.keys(t);
  if (keys.length > TIES_KEPT) { keys.sort((a, b) => Math.abs(t[a]) - Math.abs(t[b])); for (const k of keys.slice(0, keys.length - TIES_KEPT)) delete t[k]; }
  return { ...c, ties: t };
}

// For the card: "Friends with Bramble, Puck" and "Rivals with Kest"
export function tieWords(c, creatures) {
  const byId = new Map(creatures.map(o => [o.id, o])), f = [], r = [];
  for (const [id, v] of Object.entries(c.ties || {})) {
    const o = byId.get(Number(id)) || byId.get(id); if (!o || o.diedOf) continue;
    if (v >= FRIEND_AT) f.push(o.name); else if (v <= RIVAL_AT) r.push(o.name);
  }
  return { friends: f, rivals: r };
}

// ─── Friends grow from time spent close by (about an hour resting or eating side by side) ──────────
// Checked once a game minute: each pair within 1.5 tiles, both settled (resting, eating, asleep), gains
// a little. A friend of a creature with 4+ hearts slowly warms to you too (about a heart a day).
const TIE_EVERY = 60000, TIE_GAIN = 0.15, BOND_WARM = 0.5 / 60;     // bond points a minute
let lastTie = -Infinity;
export function stepTies(creatures, clock) {
  if (clock - lastTie < TIE_EVERY) return creatures;
  const mins = Math.min(10, lastTie === -Infinity ? 1 : (clock - lastTie) / 60000); lastTie = clock;
  const list = creatures.filter(c => grounded(c) && (c.state === "wander" || c.state === "eat" || c.asleep) && !(c.playUntil > clock));
  const changed = new Map(), cur = c => changed.get(c.id) || c;
  // grid so it isn't every pair in a busy homebase
  const grid = new Map();
  for (const c of list) { const k = Math.floor(c.col / 2) + "," + Math.floor(c.row / 2); (grid.get(k) || grid.set(k, []).get(k)).push(c); }
  for (const a of list) {
    const gx = Math.floor(a.col / 2), gy = Math.floor(a.row / 2);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const b of grid.get((gx + dx) + "," + (gy + dy)) || []) {
      if (b.id <= a.id || eats(a, b) || eats(b, a)) continue;
      if (Math.hypot(a.col - b.col, a.row - b.row) > 1.5) continue;
      changed.set(a.id, addTie(cur(a), b.id, TIE_GAIN * mins));
      changed.set(b.id, addTie(cur(b), a.id, TIE_GAIN * mins));
    }
  }
  // warming to you through a friend
  const byId = new Map(creatures.map(c => [c.id, cur(c)]));
  for (const c0 of creatures) {
    const c = cur(c0); if (c.isEgg || !c.ties) continue;
    const warm = Object.entries(c.ties).some(([id, v]) => v >= FRIEND_AT && heartsOf(byId.get(Number(id)) || {}) >= 4);
    if (warm && heartsOf(c) < 4) changed.set(c.id, { ...c, bond: Math.min(BOND_MAX, (c.bond ?? 0) + BOND_WARM * mins) });
  }
  return changed.size ? creatures.map(c => changed.get(c.id) || c) : creatures;
}

// ─── Play: young ones of the same kind (and grown Duskhowl) chase each other now and then ───────
// About 20 seconds; each gets a quarter of a win's experience and they grow a little closer.
const PLAY_MS = 20000, PLAY_EVERY = 5000, PLAY_CHANCE = 0.04;
const plays = c => grounded(c) && !c.asleep && c.state === "wander" && (c.fullness ?? 1) >= 0.6 && (c.hp ?? 1) >= 0.6 && (young(c) || c.species === "duskhowl");
let lastPlay = -Infinity;
export function stepPlay(creatures, clock, tick, floats) {
  let changed = null; const set = (c) => (changed ||= new Map()).set(c.id, c);
  // play ending: experience and closeness
  for (const c of creatures) if (c.playWith != null && !(c.playUntil > clock)) {
    const g = addXp(c, Math.round(winXp(c.level || 1) * 0.25)), up = levelUpMoves(c, g.level);
    let n = { ...c, playWith: null, playUntil: null, xp: g.xp, level: g.level, moves: up.moves, learned: up.learned };
    n = addTie(n, c.playWith, 1.5); set(n);
    if (g.level > (c.level || 1)) floats.push({ id: Date.now() + Math.random(), col: c.col, row: c.row - 0.9, text: `${c.name} grew to Lv${g.level}!`, color: "#93c5fd", tick });
  }
  if (clock - lastPlay >= PLAY_EVERY) {
    lastPlay = clock;
    const free = creatures.filter(c => plays(c) && !(c.playUntil > clock) && !changed?.has(c.id));
    const used = new Set();
    for (const a of free) {
      if (used.has(a.id) || Math.random() > PLAY_CHANCE) continue;
      const b = free.find(o => o.id !== a.id && !used.has(o.id) && o.species === a.species && (young(o) === young(a)) && Math.hypot(o.col - a.col, o.row - a.row) < 3 && !(tieOf(a, o) <= RIVAL_AT));
      if (!b) continue;
      used.add(a.id); used.add(b.id);
      set({ ...a, playWith: b.id, playUntil: clock + PLAY_MS, spot: null, spotPath: null });
      set({ ...b, playWith: a.id, playUntil: clock + PLAY_MS, spot: null, spotPath: null });
      floats.push({ id: Date.now() + Math.random(), col: (a.col + b.col) / 2, row: Math.min(a.row, b.row) - 0.8, text: young(a) ? "♪" : "♪♪", color: "#fde68a", tick });
    }
  }
  return changed ? creatures.map(c => changed.get(c.id) || c) : creatures;
}
// How a playing creature moves this tick: they take turns chasing, the chaser runs at the other, the
// other runs off, swapping every second and a half. Returns [dcol, drow] or null.
export function playMove(c, partner, clock, spd) {
  if (!partner || !(c.playUntil > clock) || partner.playWith !== c.id) return null;
  const chasing = (Math.floor(clock / 1500) + (c.id < partner.id ? 0 : 1)) % 2 === 0;
  let dx = partner.col - c.col, dy = partner.row - c.row; const d = Math.hypot(dx, dy) || 1;
  if (chasing && d < 0.6) return [0, 0];
  if (!chasing && d > 2.5) { dx = -dx; dy = -dy; }               // (too far: it comes back round)
  const k = (chasing ? 1 : -1) * spd * 1.4 / d;
  // a little sideways swerve so it isn't a straight line
  const sw = Math.sin(clock / 300 + c.id) * 0.5;
  return [dx * k - dy * k * sw, dy * k + dx * k * sw];
}

// ─── A Ramtarug herd's lookout at night ────────────────────────────────────────────────────────
// Three or more grown Ramtarug within 4 tiles of each other are a herd; while it sleeps, one stays awake
// as the lookout, taking turns every two hours. A sleeping herd with a lookout is much harder to hunt.
const LOOKOUT_TURN = 2 * 3600000;
let lookouts = new Set(), lookoutAt = -Infinity;
export const isLookout = c => lookouts.has(c.id);
export function herdOf(c, creatures) {
  if (c.species !== "ramtarug") return [];
  return creatures.filter(o => o.species === "ramtarug" && !o.isEgg && !o.diedOf && !young(o) && Math.hypot(o.col - c.col, o.row - c.row) < 4);
}
export function stepLookouts(creatures, clock) {
  if (clock - lookoutAt < 2000) return;
  lookoutAt = clock;
  const next = new Set(), seen = new Set(), turn = Math.floor(clock / LOOKOUT_TURN);
  for (const c of creatures) {
    if (c.species !== "ramtarug" || seen.has(c.id) || c.isEgg || c.diedOf || young(c)) continue;
    const herd = herdOf(c, creatures); for (const o of herd) seen.add(o.id);
    if (herd.length < 3) continue;
    if (!herd.some(o => o.asleep || isLookout(o))) continue;     // (only while the herd sleeps)
    const pick = [...herd].sort((a, b) => a.id - b.id)[turn % herd.length];
    next.add(pick.id);
  }
  lookouts = next;
}
// How much easier a sleeping one looks to a hunter: 1 normally, much less with a lookout in its herd
export function guardedSleep(o, creatures) {
  if (o.species !== "ramtarug" || !o.asleep) return 1;
  return herdOf(o, creatures).some(h => isLookout(h)) ? 0.3 : 1;
}

// ─── Scuffinch sound the alarm ──────────────────────────────────────────────────────────────────
// A grown Scuffinch awake within 6 tiles of a hunter as it starts stalking scolds loudly: everything
// within 5 tiles of the prey is alert for 10 minutes (harder to pick, likelier to slip away).
export const ALERT_MS = 10 * 60000;
export function soundAlarm(hunter, prey, creatures, clock) {
  const s = creatures.find(o => o.species === "scuffinch" && o.id !== prey.id && !o.isEgg && !o.diedOf && !o.asleep && !young(o) && Math.hypot(o.col - hunter.col, o.row - hunter.row) < 6);
  if (!s) return null;
  const ids = new Set(creatures.filter(o => !o.isEgg && !o.diedOf && o.id !== hunter.id && Math.hypot(o.col - prey.col, o.row - prey.row) < 5).map(o => o.id));
  return { by: s, ids, until: clock + ALERT_MS };
}
