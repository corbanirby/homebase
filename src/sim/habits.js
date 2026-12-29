import { newId } from "../engine/ids.js";
import { lifeStage } from "../creatures/species.jsx";

// ─── Signature habits at home (Behavior part 7, decided Dec 7) ────────────────
// Now and then (every 3–10 minutes), a creature that's awake, fed and idle at home does the
// thing its real animal is known for. They're for looks: none of them changes its stats.
// - Clattershell (armadillo): roots in the ground for grubs, nose down, earth flying; it leaves
//   a patch of dug earth for half an hour.
// - Shoalclaw (crayfish): next to water, builds a mud chimney over its burrow (15 seconds); the
//   chimney stands for 3 days, one per Shoalclaw (it rebuilds when it's gone).
// - Flintback (fence lizard): bobs push-ups; also whenever another creature comes within 2.5
//   tiles of it (a rival), at most once a minute.
// - Scuffinch (brown thrasher): sings, doubled phrases (♪ ♪); perched on a treetop it sings too.
// - Duskhowl (coyote): yip-howls once each evening at dusk.
// - Thrummet drones up in its tree (birds.js), already.
// - Kudzoon (kudzu, added Dec 8): basks, turning its leaves full to the sun for a while (kudzu
//   leaves really do track the sun); only in daylight.
const MIN = 60000;
const HABITS = {
  clattershell: { kind: "dig", ticks: 100, ok: (c, e) => ["grass", "flower", "dirt", "sand", "clay", "needles", "marsh"].includes(e.tileAt(c.col, c.row)) },
  shoalclaw: { kind: "chimney", ticks: 300, ok: (c, e) => !e.props.some(p => p.type === "chimney" && p.by === c.id) && e.nearWater(c.col, c.row) },
  flintback: { kind: "pushups", ticks: 60 },
  scuffinch: { kind: "song", ticks: 120 },
  kudzoon: { kind: "bask", ticks: 400, ok: (c, e) => e.day >= 0.5 },
};
const WET = new Set(["water", "creek", "shoal"]);
// One step of a creature's habit. Returns null (carry on as usual) or { busy, habit, nextHabit,
// prop?, float? }: busy means it stays where it is doing it this step.
export function habitStep(c, e) {
  const tileAt = (x, y) => e.map[Math.floor(y)]?.[Math.floor(x)];
  const env = { ...e, tileAt, nearWater: (x, y) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (WET.has(tileAt(x + dc, y + dr))) return true; return false; } };
  // Doing it now
  if (c.habit) {
    // (Dec 29 fix, Corban: a Scuffinch "sang" for hours) the step count restarts at 0 when the game loads,
    // so a habit saved mid-way could look like it had hours left; none lasts more than 400 steps
    if (e.tick < c.habit.until && c.habit.until - e.tick <= 500) return { busy: true, habit: c.habit };
    const out = { busy: false, habit: null, nextHabit: e.clock + (3 + Math.random() * 7) * MIN };
    if (c.habit.kind === "dig") out.prop = { id: newId(), type: "dug", col: c.col, row: c.row + 0.1, until: e.clock + 30 * MIN };
    if (c.habit.kind === "chimney") out.prop = { id: newId(), type: "chimney", by: c.id, col: c.col + 0.35, row: c.row + 0.05, until: e.clock + 3 * 24 * 60 * MIN };
    return out;
  }
  const st = lifeStage(c).id; if (st === "baby" && c.species !== "flintback") return null;
  // One Duskhowl howling sets off the rest, one after another (part 8, Dec 7)
  if (c.species === "duskhowl" && st !== "baby" && (c.howledAt ?? -1e15) < e.clock - 60 * MIN && e.others.some(o => o.id !== c.id && o.species === "duskhowl" && o.habit?.kind === "howl") && Math.random() < 0.08)
    return { busy: true, habit: { kind: "howl", until: e.tick + 70 }, howledAt: e.clock, float: "ow-oooo!" };
  // A Duskhowl yip-howls once each evening, at dusk
  if (c.species === "duskhowl" && st !== "baby" && e.day < 0.6 && e.day > 0.2 && (c.howledAt ?? -1e15) < e.clock - 12 * 60 * MIN)
    return { busy: true, habit: { kind: "howl", until: e.tick + 80 }, howledAt: e.clock, float: "Yip-yip… ow-oooo!" };
  // A Flintback bobs at a rival that comes close
  if (c.species === "flintback" && (c.rivalAt ?? -1e15) < e.clock - MIN && e.others.some(o => o.id !== c.id && !o.isEgg && !o.air && !o.perch && Math.hypot(o.col - c.col, o.row - c.row) < 2.5))
    return { busy: true, habit: { kind: "pushups", until: e.tick + 60 }, rivalAt: e.clock };
  const h = HABITS[c.species]; if (!h) return null;
  if (c.nextHabit == null) return { busy: false, nextHabit: e.clock + (1 + Math.random() * 6) * MIN };
  if (e.clock < c.nextHabit || !e.idle) return null;
  if (h.ok && !h.ok(c, env)) return { busy: false, nextHabit: e.clock + 2 * MIN };
  return { busy: true, habit: { kind: h.kind, until: e.tick + h.ticks }, float: h.kind === "song" ? "♪ ♪" : h.kind === "bask" ? "basks in the sun" : null };
}
