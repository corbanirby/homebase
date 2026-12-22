import { isPassable, treeStands } from "../world/tiles.js";
import { lifeStage } from "../creatures/species.jsx";

// ─── Resting and shelter (Behavior part 3, decided Dec 7) ────────────────────
// When its rest time comes (its daily rhythm), a creature goes to a shelter that suits its real
// animal, within 8 tiles (one near its favourite spot preferred), and sleeps there. No shelter
// near: it sleeps where it is.
//   kind "cover":  in reeds / tall grass / kudzu (the cover hides its lower half)
//   kind "rock":   on stone or granite (tucked into a crack)
//   kind "burrow": dug into the ground (only the mound and its hole show)
//   kind "tree":   at the foot of a standing tree (Possumbra curled at the base)
//   kind "trunk":  clinging to a standing tree's trunk (grown Thrummet)
// The Scuffinch roosts in a tree first (birds.js); this is where it sleeps with no tree near.
const COVER = ["reeds", "tallgrass", "kudzu"];
const SHELTERS = {
  scuffinch: { kind: "cover", tiles: COVER },
  flintback: { kind: "rock", tiles: ["stone", "granite"] },
  thrummet: st => st === "baby" || st === "adolescent" ? { kind: "burrow", tiles: ["dirt", "grass", "clay", "needles"] } : [{ kind: "trunk" }, { kind: "cover", tiles: COVER }],
  shoalclaw: { kind: "cover", tiles: ["marsh", "reeds", "sand"], nearWater: true },
  glimmerwick: { kind: "cover", tiles: ["reeds", "tallgrass"] },
  possumbra: [{ kind: "tree" }, { kind: "cover", tiles: COVER }],
  clattershell: { kind: "burrow", tiles: ["dirt", "clay", "grass", "needles", "sand"] },
  duskhowl: { kind: "cover", tiles: COVER },
  ramtarug: { kind: "cover", tiles: ["reeds", "marsh"], nearWater: true },
};
export function shelterOf(c) {
  const s = SHELTERS[c.species]; return typeof s === "function" ? s(lifeStage(c).id) : s || null;
}
const isTree = t => t === "tree" || t === "pine";
const WET = new Set(["water", "creek", "shoal"]);
const nearWater = (map, c, r) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (WET.has(map[r + dr]?.[c + dc])) return true; return false; };
// Does tile (c, r) suit shelter s? (trees: the tile at the foot of a standing tree)
function suits(map, s, c, r) {
  if (s.kind === "shallows") return map[r]?.[c] === "water" && isPassable(map, c + 0.5, r + 0.5); // (only shallow water is passable to a wader)
  if (s.kind === "tree" || s.kind === "trunk") return isTree(map[r - 1]?.[c]) && treeStands(map, c, r - 1) && isPassable(map, c + 0.5, r + 0.5);
  return s.tiles.includes(map[r]?.[c]) && isPassable(map, c + 0.5, r + 0.5) && (!s.nearWater || nearWater(map, c, r));
}
// The best shelter tile within R tiles: nearest, leaning toward its favourite spot, not one another
// creature has taken (a species with a second choice, like Possumbra's reeds with no tree near, tries it next)
// (Dec 22) first: shelters to try before its usual ones (a grown Ramtarug on a hot afternoon: the shallows)
export function findShelter(c, map, spot = null, taken = new Set(), R = 8, first = null) {
  const ss = shelterOf(c); if (!ss && !first) return null;
  for (const s of [].concat(first || [], ss || [])) { const f = findOne(c, s, map, spot, taken, R); if (f) return f; }
  return null;
}
function findOne(c, s, map, spot, taken, R) {
  const c0 = Math.floor(c.col), r0 = Math.floor(c.row);
  let best = null, bs = Infinity;
  for (let r = r0 - R; r <= r0 + R; r++) for (let x = c0 - R; x <= c0 + R; x++) {
    const d = Math.hypot(x + 0.5 - c.col, r + 0.5 - c.row);
    if (d > R || taken.has(x + "," + r) || !suits(map, s, x, r)) continue;
    const score = d + (spot ? 0.5 * Math.hypot(x - spot.col, r - spot.row) : 0);
    if (score < bs) { bs = score; best = { col: x, row: r, kind: s.kind }; }
  }
  return best;
}
// Where it lies in a shelter tile (at a tree's foot: right up against the trunk)
export const shelterPos = sh => ({ col: sh.col + 0.5, row: sh.kind === "tree" || sh.kind === "trunk" ? sh.row + 0.2 : sh.row + 0.5 });
