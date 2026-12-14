import { awakeTime } from "./species.jsx";

// ─── Bond (stage 10, decided Dec 12–13) ───────────────────────────────────────
// Each creature's bond with you: 0–100 (5 hearts of 20), building on up to 120 as a reserve that
// does nothing itself but cushions a faint (a thin gold bar under the hearts).
// - Starts: hatched at your homebase 40; caught 5–20 by temper (timid 20, middling 12, aggressive 5).
// - Builds: a battle won +2 for each creature that fought (+1 more if the foe was at or above its
//   level); +1 per 300 steps on your vine; hand-feeding +1 a meal, up to +3 a day; coming back
//   from foraging or basking on its own +1 (+2 if it won a fight out there).
// - Lowers: fainting in battle −20 (how far it runs off is decided by the bond before that);
//   running from a battle −2 for each creature that fought; starving −1 for each hour its fullness
//   sits empty; neglect −1 a week with no battle, trip or hand-feeding, never below the last full
//   heart it earned.
// - Changes: its stats in battle, whether it obeys, whether it runs off when it faints or wanders
//   off when let out, and whether it comes to greet you.
export const BOND_MAX = 120, HEART = 20;
export const temperOf = c => { const ag = c.dna?.aggression ?? 0.5; return ag > 0.7 ? "aggressive" : ag < 0.35 ? "timid" : "middling"; };
export const caughtBond = c => ({ timid: 20, middling: 12, aggressive: 5 })[temperOf(c)];
export const HATCHED_BOND = 40;
export const bondOf = c => c.bond ?? (c.motherId != null || c.fatherId != null ? HATCHED_BOND : 30);
export const heartsOf = c => Math.min(5, Math.floor(bondOf(c) / HEART));
// Gains get harder with each heart: full rate up to 1 heart, then half as much for each heart after
// (1→2 ½, 2→3 ¼, 3→4 ⅛, 4→5 1/16, and 1/32 into the reserve above 5). A gain that crosses a
// heart is worked out piece by piece.
const GAIN_K = [1, 0.5, 0.25, 0.125, 0.0625, 0.03125];
function gainBond(b, n) {
  while (n > 1e-9 && b < BOND_MAX) {
    const h = Math.min(5, Math.floor(b / HEART)), k = GAIN_K[h];
    const edge = h < 5 ? (h + 1) * HEART : BOND_MAX, room = (edge - b) / k;
    if (n <= room) return b + n * k;
    b = edge; n -= room;
  }
  return b;
}
// Change a creature's bond (kept in 0–120; neglect can't take it below the last full heart earned)
export function addBond(c, n, { neglect = false } = {}) {
  const b0 = bondOf(c), top = Math.max(c.bondTop ?? 0, Math.floor(Math.min(100, b0) / HEART) * HEART);
  let b = n > 0 ? gainBond(b0, n) : Math.max(0, b0 + n);
  b = Math.min(BOND_MAX, b);
  if (neglect) b = Math.max(b, Math.min(b0, top));
  return { ...c, bond: b, bondTop: Math.max(top, Math.floor(Math.min(100, b) / HEART) * HEART) };
}
// Saves from before Bond: a creature with parents hatched here (40); the rest were your starters or
// caught, and have been with you a while (30)
export const withBond = c => c.isEgg || c.bond != null ? c : { ...c, bond: bondOf(c) };

// In battle: all six stats by hearts (0 −3%, 1 none, 2 +2%, 3 +4%, 4 +6%, 5 +8%); wild ones none
const BOND_STAT = [0.97, 1, 1.02, 1.04, 1.06, 1.08];
export const bondStatK = c => c.wild ? 1 : BOND_STAT[heartsOf(c)];
// At 5 hearts, once a battle, a 10% chance to hold on at 1 health instead of fainting
export const HOLD_ON = 0.1;

// Obedience: the hearts its own level needs (under 20 none, 20s two … 50+ five); short of that,
// the chance it disobeys a turn: ½ heart short 25%, 1 short 50%, 2 short 90%, 3+ always
export const heartsNeeded = c => { const L = c.level || 1; return L < 20 ? 0 : Math.min(5, Math.floor(L / 10)); };
export function disobeyChance(c) {
  if (c.wild) return 0;
  const short = heartsNeeded(c) - Math.min(100, bondOf(c)) / HEART;
  if (short <= 0) return 0;
  const pts = [[0, 0], [1, 0.5], [2, 0.9], [3, 1]];
  for (let i = 1; i < pts.length; i++) if (short <= pts[i][0]) { const [a, pa] = pts[i - 1], [b, pb] = pts[i]; return pa + (pb - pa) * (short - a) / (b - a); }
  return 1;
}
// How it disobeys: 40% another of its 4 moves, 40% nothing, 20% a status that fits its temper
// (aggressive Berserk, timid Fear, middling Confusion; Drowsy outside its active hours)
export function disobey(c, day) {
  const r = Math.random();
  if (r < 0.4) return { kind: "move" };
  if (r < 0.8) return { kind: "nothing", text: ["won't listen", "snaps at you", "turns its back on you"][Math.floor(Math.random() * 3)] };
  const status = !awakeTime(c, day) ? "drowsy" : { aggressive: "berserk", timid: "fear", middling: "confusion" }[temperOf(c)];
  return { kind: "status", status };
}

// Fainting: how far it runs off, by its bond before the −20 (5 hearts stays with you)
export const RUN_TILES = { 4: [6, 10], 3: [15, 25], 2: [30, 40], 1: [45, 55], 0: [60, 70] };
// Letting it out to forage or bask: the chance it wanders off instead of coming back
export const WANDER = [0.15, 0.10, 0.07, 0.04, 0.02, 0];
export const LOST_DAY = 24 * 3600000, DRIFT_MS = 5 * 60000, DRIFT_TILES = 5;
