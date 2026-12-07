// ─── Reacting to you (Behavior part 6, decided Dec 7) ────────────────────────
// A wild creature that notices you reacts the way its real animal would, on the map, before
// any battle (birds and Thrummet fly off: birds.js):
// - Possumbra (opossum): timid and middling ones fall over and play dead for 20–40 seconds,
//   then get up and wander off. Start a battle while it's playing dead and its first turn is a
//   free Play Dead (your first attack misses). Aggressive ones hiss and charge.
// - Flintback (fence lizard): stops and bobs push-ups as a warning for 3 seconds; if you're
//   still close, bold ones charge and the rest run. Nearly caught while running (you within
//   1.5 tiles), it drops its tail (left wriggling on the ground) and dashes off at double speed;
//   it then has no tail to drop in a battle.
// - Shoalclaw (crayfish): flips backward, fast, to the nearest water (facing you) and is gone.
// - Clattershell (armadillo): surprised within 2 tiles, it leaps straight up, then runs.
// - Duskhowl (coyote): an aggressive one at night notices you from 10 tiles and stalks you,
//   keeping 6–8 tiles behind, quiet, for up to a minute, then charges: the battle starts with
//   its Stalk ready (its first hit is a sure critical). Otherwise it slips away.
// - Kudzoon, Glimmerwick, Ramtarug: freeze (a Glimmerwick's glow goes out), and only once you're
//   within 2 tiles do they hide, run or charge.
// - Others: as before by temper (charge, run, hide), but a calm one (aggression under 0.5) is
//   sometimes curious first and takes a few steps toward you.
const S = 20; // ticks a second
const WET = new Set(["water", "creek", "shoal"]);

export const byTemper = ag => ag > 0.7 ? "charge" : ag < 0.35 ? "flee" : "hide";
const FLOAT = { charge: ["!", "#f87171"], flee: ["?!", "#e2e8f0"], hide: ["…", "#e2e8f0"] };
export const temperFloat = m => FLOAT[m] || null;

// How far off a creature notices you
export const noticeRange = (c, night) => c.species === "duskhowl" && c.dna.aggression > 0.7 && night ? 10 : 4;

// Its first reaction: { mood, set (fields to keep), float: [text, colour] }
export function firstReaction(c, d, tick, night, map) {
  const ag = c.dna.aggression, rnd = (a, b) => Math.round(a + Math.random() * (b - a));
  switch (c.species) {
    case "possumbra":
      return ag > 0.7 ? { mood: "charge", float: ["Hss!", "#f87171"] } : { mood: "dead", set: { reactUntil: tick + rnd(20 * S, 40 * S) }, float: ["flop", "#e2e8f0"] };
    case "flintback":
      return { mood: "pushups", set: { reactUntil: tick + 3 * S }, float: ["!", "#fde68a"] };
    case "shoalclaw": {
      const w = nearestWater(map, c.col, c.row, 8);
      return w ? { mood: "backflip", set: { target: w } , float: ["!", "#e2e8f0"] } : { mood: "flee", float: FLOAT.flee };
    }
    case "clattershell":
      if (d < 2) return { mood: "leap", set: { reactUntil: tick + 16 }, float: ["!", "#fde68a"] };
      break;
    case "duskhowl":
      if (ag > 0.7 && night) return { mood: "prowl", set: { reactUntil: tick + 60 * S } };
      return { mood: "flee", float: FLOAT.flee };
    case "kudzoon": case "glimmerwick": case "ramtarug":
      return { mood: "freeze" };
  }
  if (ag < 0.5 && Math.random() < 0.3) return { mood: "curious", set: { reactUntil: tick + 3 * S } };
  const m = byTemper(ag); return { mood: m, float: FLOAT[m] };
}
function nearestWater(map, col, row, R) {
  let best = null, bd = Infinity; const c0 = Math.floor(col), r0 = Math.floor(row);
  for (let r = r0 - R; r <= r0 + R; r++) for (let c = c0 - R; c <= c0 + R; c++) if (WET.has(map[r]?.[c])) {
    const d = Math.hypot(c + 0.5 - col, r + 0.5 - row); if (d < bd) { bd = d; best = { col: c + 0.5, row: r + 0.5 }; }
  }
  return best;
}
