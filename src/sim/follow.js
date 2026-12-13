import { heartsOf, temperOf } from "../creatures/bond.js";
import { dietOf } from "../creatures/diet.js";
import { awakeTime } from "../creatures/species.jsx";
import { isCover, isPassable, tileAt } from "../world/tiles.js";
import { wildPlants } from "./outside.js";
import { sky } from "../world/sky.js";

// ─── Distractions while following you (Bond, decided Dec 13) ─────────────────
// The one following you on a trip now and then gets distracted, more often the lower its bond
// (about every 10 minutes at 4 hearts, every 2 at 0; never at 5). What it goes for comes from what
// its kind does: food it eats nearby (stops to eat), remains (scavengers), a wild creature (hunters
// and aggressive ones run ahead to battle it, curious ones go to look, timid ones hide), its
// off-hours (sits down and dozes), its favourite spot (water or mud for Shoalclaw and Ramtarug, sun
// for Kudzoon). With 3+ hearts it comes back on its own after a few seconds; below that it waits
// for you to walk over and call it. Get more than about 15 tiles from it and it has wandered off.
const EVERY_MIN = [2, 4, 6, 8, 10];
export const LINGER_TICKS = [100, 160];      // 5–8 seconds once it gets there
export const WANDER_DIST = 15;
const WATERY = new Set(["creek", "shoal", "spring", "mud"]);

function nearest(list, col, row, R) {
  let best = null, bd = R;
  for (const x of list) { const d = Math.hypot(x.col - col, x.row - row); if (d < bd) { bd = d; best = x; } }
  return best;
}
function tileNear(map, col, row, R, ok) {
  let best = null, bd = R;
  for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
    const c = Math.floor(col) + dc, r = Math.floor(row) + dr, d = Math.hypot(dc, dr);
    if (d < bd && ok(c, r)) { bd = d; best = { col: c + 0.5, row: r + 0.5 }; }
  }
  return best;
}
// Maybe a distraction now (called about once a second of game time): null or
// { kind: "chase"|"look"|"hide"|"eat"|"sleep"|"spot", wildId?, col, row, remainsId? }
export function pickDistraction(state, fc, pos, map, dtMs) {
  const h = heartsOf(fc); if (h >= 5) return null;
  if (Math.random() > dtMs / (EVERY_MIN[h] * 60000)) return null;
  const wilds = (state.trip?.wilds || []).filter(w => !w.air && !w.perch && !w.burrowed);
  const d = dietOf(fc), temper = temperOf(fc), opts = [];
  const w8 = nearest(wilds, pos.col, pos.row, 8);
  if (w8) {
    if (d.hunts || temper === "aggressive") opts.push({ kind: "chase", wildId: w8.id, col: w8.col, row: w8.row });
    else if (temper === "timid") { const cv = tileNear(map, pos.col, pos.row, 4, (c, r) => isCover(map, c, r) && isPassable(map, c, r)); if (cv) opts.push({ kind: "hide", ...cv }); }
    else opts.push({ kind: "look", wildId: w8.id, col: w8.col, row: w8.row });
  }
  const eats = new Set([...(d.graze || []), ...(d.sap || []), ...(d.nectar || [])]);
  const pl = nearest(wildPlants(state.world).filter(p => eats.has(p.species)), pos.col, pos.row, 7);
  if (pl) opts.push({ kind: "eat", col: pl.col, row: pl.row });
  if (d.remains) { const rm = nearest(state.world?.remains || [], pos.col, pos.row, 8); if (rm) opts.push({ kind: "eat", col: rm.col, row: rm.row, remainsId: rm.id }); }
  if (!awakeTime(fc, sky("out").day)) opts.push({ kind: "sleep", col: pos.col, row: pos.row });
  if (fc.species === "shoalclaw" || fc.species === "ramtarug") { const wt = tileNear(map, pos.col, pos.row, 6, (c, r) => WATERY.has(tileAt(map, c, r))); if (wt) opts.push({ kind: "spot", ...wt }); }
  if (fc.species === "kudzoon") { const sun = tileNear(map, pos.col, pos.row, 5, (c, r) => isPassable(map, c, r) && !isCover(map, c, r) && Math.random() < 0.3); if (sun) opts.push({ kind: "spot", ...sun }); }
  if (!opts.length) return null;
  return opts[Math.floor(Math.random() * opts.length)];
}
export const DISTRACT_TEXT = { chase: "runs off after a wild creature!", look: "goes to have a look", hide: "darts off to hide", eat: "stops to eat", sleep: "sits down and dozes off", spot: "wanders off to a spot it likes" };
