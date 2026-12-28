import { uniqueNames } from "../creatures/resident.js";
import { newId } from "../engine/ids.js";
import { isPassable, isCover } from "../world/tiles.js";
import { dietOf } from "../creatures/diet.js";
import { strengthOf } from "../creatures/leveling.js";
import { battleStats } from "../battle/engine.js";
import { awakeTime } from "../creatures/species.jsx";
import { sky } from "../world/sky.js";
import { wildAt, levelAt } from "./outside.js";
import { heartsOf } from "../creatures/bond.js";
import { RUN_TILES, LOST_DAY, DRIFT_MS, DRIFT_TILES } from "../creatures/bond.js";

// ─── Lost creatures (Bond, decided Dec 12) ────────────────────────────────────
// One that faints in battle with under 5 hearts bolts off when the battle ends (the weaker its
// bond, the farther: RUN_TILES), and one let out to forage or bask may wander off instead of coming
// back. It hides in cover out in the world, kept in `state.lost` ({ c, col, row, phase, ... })
// rather than with your creatures, so it isn't at home or on your vine.
// - Every 5 minutes it isn't found it moves about 5 tiles, each time in a new random direction.
// - Hurt, it heals slowly by itself (about from 5% to half over a day); past half it's no longer
//   fainted but stays hidden.
// - Walk up to it and press Act to bring it back. Still lost after a day, it goes wild.
// - A wild hunter nearby may find it: a fight to the end with whatever health it has.
const RUN_SPEED = 0.22, HEAL_PER_MS = 0.45 / LOST_DAY, DIRS = 16;
const strength = c => strengthOf(battleStats(c));

// A hiding place about `dist` tiles from (col, row): cover if there is any near. In a random direction,
// or (`toward`, an angle) roughly that way
function spotAround(map, col, row, dist, toward = null) {
  for (let t = 0; t < 30; t++) {
    const a = toward == null ? Math.random() * Math.PI * 2 : toward + (Math.random() - 0.5) * (t < 15 ? 1 : 2.5), d = dist * (0.85 + Math.random() * 0.3);
    const c0 = Math.floor(col + Math.cos(a) * d), r0 = Math.floor(row + Math.sin(a) * d);
    let best = null;
    for (let dr = -2; dr <= 2 && !best; dr++) for (let dc = -2; dc <= 2; dc++) {
      const c = c0 + dc, r = r0 + dr;
      if (isPassable(map, c, r) && isCover(map, c, r)) { best = { col: c + 0.5, row: r + 0.6 }; break; }
    }
    if (best) return best;
    if (isPassable(map, c0, r0)) return { col: c0 + 0.5, row: r0 + 0.6 };
  }
  return { col, row };
}
// Off it goes: out of your creatures and off your vine, running to a hiding place
export function loseCreature(state, c, map, { hearts = 0, from = null, hurt = true, why = "faint" } = {}) {
  const at = from || { col: c.col, row: c.row };
  const range = RUN_TILES[Math.max(0, Math.min(4, hearts))] || [6, 10];
  const dist = why === "faint" ? range[0] + Math.random() * (range[1] - range[0]) : 2 + Math.random() * 3;
  // (Dec 20: it runs for safety, toward the weakest ground it can see: of a dozen ways it could go, the
  // one where the wild creatures are weakest, so it doesn't bolt deeper into a strong area)
  let to = null, best = Infinity;
  for (let k = 0; k < 12; k++) {
    const sp = spotAround(map, at.col, at.row, dist, (k + Math.random()) / 12 * Math.PI * 2);
    const sc = state.world ? levelAt(state.world, sp.col, sp.row) + Math.random() * 0.8 : Math.random();
    if (sc < best) { best = sc; to = sp; }
  }
  const clock = state.clock || 0;
  const entry = { id: c.id, c: { ...c, air: null, perch: null }, col: at.col, row: at.row, tcol: to.col, trow: to.row, phase: "run", hurt, why, at: clock, driftAt: clock + DRIFT_MS };
  const gone = id => id !== c.id;
  const trip = state.trip ? { ...state.trip, bag: (state.trip.bag || []).filter(gone), follow: state.trip.follow?.id === c.id ? null : state.trip.follow } : state.trip;
  return { ...state, creatures: state.creatures.filter(o => o.id !== c.id), vine: (state.vine || []).filter(gone), pack: (state.pack || []).filter(gone),
    holding: state.holding === c.id ? null : state.holding, trip, lost: [...(state.lost || []), entry] };
}
// Found it: back with you (on your vine if there's room, otherwise in your bag)
export function findLost(state, id) {
  const e = (state.lost || []).find(l => l.id === id); if (!e) return state;
  const c = { ...e.c, col: e.col, row: e.row, dcol: 0, drow: 0, hp: Math.max(0.05, e.c.hp ?? 0.05) };
  const toVine = (state.vine || []).length < 6;
  return { ...state, lost: state.lost.filter(l => l.id !== id), creatures: uniqueNames([...state.creatures, c]),   // (Dec 28: if its name was given out meanwhile, it gets a number)
    vine: toVine ? [...(state.vine || []), id] : state.vine,
    trip: state.trip && !toVine ? { ...state.trip, bag: [...(state.trip.bag || []), id] } : state.trip };
}
// Time passing for the lost (also while you're at home or away): running, drifting, healing.
// Coming home (Dec 20): once it has healed, each move it makes heads toward your door with a chance of
// its hearts / 5 (none at 0 hearts, 4 in 5 at 4), otherwise it wanders as before; within a few tiles of
// the door it's home. Returns { state, wild: [entries gone wild], home: [entries that made it home] }
export const HOME_R = 3;
export function stepLost(state, map, dtMs, door = null) {
  if (!state.lost?.length) return { state, wild: [], home: [] };
  const clock = state.clock || 0, wild = [], home = [];
  const lost = [];
  for (const e0 of state.lost) {
    let e = e0;
    if (clock - e.at >= LOST_DAY) { wild.push(e); continue; }
    if (e.phase === "run") {
      const dx = e.tcol - e.col, dy = e.trow - e.row, d = Math.hypot(dx, dy), step = RUN_SPEED * Math.max(1, dtMs / 50);
      e = d <= step ? { ...e, col: e.tcol, row: e.trow, phase: "hide" } : { ...e, col: e.col + dx / d * step, row: e.row + dy / d * step, dcol: dx / d, drow: dy / d };
    } else {
      while (clock >= e.driftAt) {
        const homing = door && !e.hurt && Math.random() < heartsOf(e.c) / 5;
        const to = spotAround(map, e.col, e.row, DRIFT_TILES, homing ? Math.atan2(door.r + 0.5 - e.row, door.c + 0.5 - e.col) : null);
        e = { ...e, col: to.col, row: to.row, driftAt: e.driftAt + DRIFT_MS };
        if (door && Math.hypot(e.col - door.c - 0.5, e.row - door.r - 0.5) < HOME_R) break;
      }
      if (door && Math.hypot(e.col - door.c - 0.5, e.row - door.r - 0.5) < HOME_R) { home.push(e); continue; }
    }
    if (e.hurt || (e.c.hp ?? 1) < 1) {
      const hp = Math.min(1, (e.c.hp ?? 0.05) + HEAL_PER_MS * dtMs);
      e = { ...e, c: { ...e.c, hp, age: (e.c.age || 0) + dtMs }, hurt: hp < 0.5 };
    } else e = { ...e, c: { ...e.c, age: (e.c.age || 0) + dtMs } };
    lost.push(e);
  }
  return { state: { ...state, lost }, wild, home };
}
// While you're out there: a wild hunter close by may find one hiding. A fight to the end with
// whatever health it has; the odds go by strength × health. Returns { state, events }
export function huntLost(state, tick) {
  const wilds = state.trip?.wilds || [], events = [];
  if (!state.lost?.length || !wilds.length || tick % 20) return { state, events };
  const day = sky("out").day;
  let lost = state.lost, changed = false;
  for (const e of state.lost) {
    if (e.phase !== "hide") continue;
    const h = wilds.find(w => dietOf(w).hunts && !w.asleep && awakeTime(w, day) && Math.hypot(w.col - e.col, w.row - e.row) < 6);
    if (!h || Math.random() > 0.03) continue;
    const mine = strength(e.c) * Math.max(0.05, e.c.hp ?? 0.05), theirs = strength({ ...h, wild: true });
    const survives = Math.random() < mine / (mine + theirs * 0.75);
    changed = true;
    if (survives) { lost = lost.map(l => l.id === e.id ? { ...l, c: { ...l.c, hp: Math.max(0.05, (l.c.hp ?? 0.05) * 0.6) }, fended: (l.fended || 0) + 1 } : l); events.push({ type: "fended", e, hunter: h }); }
    else { lost = lost.filter(l => l.id !== e.id); events.push({ type: "killed", e, hunter: h }); }
  }
  return { state: changed ? { ...state, lost } : state, events };
}
export const lostNear = (state, col, row, r = 1.6) => (state.lost || []).find(e => e.phase === "hide" && Math.hypot(e.col - col, e.row - row) < r);
export const newLostId = newId;

// While you aren't near it (at home, out somewhere else, or with the game closed: decided Dec 20), a
// wild hunter can still come across one hiding. Every 5 minutes there's a 1-in-100 chance something
// from that area passes close by; if it's a hunter that's awake, it's the same fight to the end as
// above. (So the danger goes with how many hunters live in that area: where Duskhowl are common
// it's real, near the door it's next to none.) `far`: only lost ones farther than this from (col, row).
export const PASS_CHANCE = 0.01;
export function huntLostAway(state, dtMs, far = null) {
  if (!state.lost?.length || !state.world) return { state, events: [] };
  const day = sky("out").day, events = [];
  let lost = state.lost, changed = false;
  for (const e of state.lost) {
    if (e.phase !== "hide") continue;
    if (far && Math.hypot(e.col - far.col, e.row - far.row) < far.dist) continue;
    const n = dtMs / DRIFT_MS; let tries = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    tries = Math.min(tries, 400);
    for (let k = 0; k < tries; k++) {
      if (Math.random() >= PASS_CHANCE) continue;
      const h = wildAt(state.world, e.col, e.row);
      if (!h || !dietOf(h).hunts || h.asleep || !awakeTime(h, day)) continue;
      const cur = lost.find(l => l.id === e.id); if (!cur) break;
      const mine = strength(cur.c) * Math.max(0.05, cur.c.hp ?? 0.05), theirs = strength({ ...h, wild: true });
      changed = true;
      if (Math.random() < mine / (mine + theirs * 0.75)) { lost = lost.map(l => l.id === e.id ? { ...l, c: { ...l.c, hp: Math.max(0.05, (l.c.hp ?? 0.05) * 0.6) }, fended: (l.fended || 0) + 1 } : l); events.push({ type: "fended", e: cur, hunter: h }); }
      else { lost = lost.filter(l => l.id !== e.id); events.push({ type: "killed", e: cur, hunter: h }); break; }
    }
  }
  return { state: changed ? { ...state, lost } : state, events };
}

// Calling out (Dec 20): every lost one hiding within earshot answers: it rustles hard in its cover and
// cries out, and off screen you're shown which way the sound came from. Earshot goes by bond: 10 tiles a
// heart (5 at none). Returns the ones that answered.
export const callRange = c => Math.max(5, heartsOf(c) * 10);
export const answersCall = (state, col, row) => (state.lost || []).filter(e => e.phase === "hide" && Math.hypot(e.col - col, e.row - row) <= callRange(e.c));
