// ─── The grown land: making it, saving it, letting time pass (Dec 17) ─────────
// A second door at the homebase leads here. The land and its forest are kept apart from the main
// save (they're big), under their own key. One real day is one year for the trees and the ground;
// you can also grow it faster from the panel while you're there.
import { ground } from "./ground.js";
import { newForest, year, plantFew, refreshGrid } from "./forest.js";
import { timeSpeed } from "../world/land.js";

const KEY = "homebase-grown-v1";
export const YEAR_MS = 24 * 60 * 60 * 1000;   // one real day is one year
const MAX_CATCHUP_YEARS = 200;

let forest = null;
export const grownForest = () => forest;

// Load the saved land, or grow a new one (the long past of rain takes a moment)
export function openGrown() {
  if (forest) return forest;
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || "null");
    if (o && o.v === 1 && ground.load(o.ground)) {
      forest = o.forest;
      // (Dec 17: trees were spread out to the player's scale; a forest grown the old, crowded way is cleared, the land kept)
      if ((forest.v || 1) < 2) { forest = { ...newForest(forest.seed), door: forest.door, lastAt: Date.now() }; }
      if (forest.door) ground.clearBoulders(forest.door.c, forest.door.r, 110);
      refreshGrid(forest); ground.setCanopy(forest.trees); ground.setLogs(forest.logs); return forest;
    }
  } catch (e) { /* start over */ }
  return newGrown();
}
export function newGrown(seed = 1 + Math.floor(Math.random() * 998)) {
  ground.newLand({ seed });
  forest = newForest(seed);
  forest.door = ground.doorSpot();
  ground.clearBoulders(forest.door.c, forest.door.r, 110);   // (the doorway stays clear)
  saveGrown();
  return forest;
}
export function saveGrown() {
  if (!forest) return;
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ground: ground.save(), forest })); } catch (e) { /* storage full: keep playing */ }
}
// Years that passed in real time since you were last here
export function catchUpGrown(now = Date.now()) {
  if (!forest) return 0;
  const ms = (now - (forest.lastAt || now)) * timeSpeed();
  const n = Math.min(MAX_CATCHUP_YEARS, Math.floor(ms / YEAR_MS));
  for (let i = 0; i < n; i++) year(forest);
  forest.lastAt = n >= MAX_CATCHUP_YEARS ? now : (forest.lastAt || now) + n * YEAR_MS / timeSpeed();
  if (n) saveGrown();
  return n;
}
// Grow faster on purpose (from the panel): these years don't move the real-time clock
export function growYears(n) { for (let i = 0; i < n; i++) year(forest); }
export { plantFew };
