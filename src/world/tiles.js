
// ─── Tile definitions ─────────────────────────────────────────────────────────
// passable: creatures and the player can walk here
// cover:    drawn in front of whoever stands in it (tall reeds hide a creature's lower half)
// object:   drawn as an upright object sorted with creatures (trees)
// fast:     walking here is quicker (worn paths)
export const TILES = {
  grass:  { id:"grass",  passable:true  },
  flower: { id:"flower", passable:true  },
  dirt:   { id:"dirt",   passable:true  },
  stone:  { id:"stone",  passable:true  },
  marsh:  { id:"marsh",  passable:true  },
  reeds:  { id:"reeds",  passable:true,  cover:true },
  water:  { id:"water",  passable:false },
  sand:   { id:"sand",   passable:true  },
  path:   { id:"path",   passable:true,  fast:true },
  tree:   { id:"tree",   passable:false, object:true, trunk:0.22 }, // trunk: you only bump into the trunk (its radius, in tiles)
  edge:   { id:"edge",   passable:false, object:true }, // the leafy wall at the edge of your pod
  mother: { id:"mother", passable:false, object:true }, // the mother plant
  landdoor: { id:"landdoor", passable:false, object:true }, // the second door, to the grown land (Dec 17)
  // Atlanta (the shared world)
  needles:  { id:"needles",  passable:true  },              // pine-needle floor
  clay:     { id:"clay",     passable:true  },              // red Georgia clay
  granite:  { id:"granite",  passable:true  },              // bare granite outcrop
  tallgrass:{ id:"tallgrass",passable:true,  cover:true },  // creatures hide in it
  kudzu:    { id:"kudzu",    passable:true,  cover:true },
  creek:    { id:"creek",    passable:true,  slow:true },   // shallow, wadeable
  shoal:    { id:"shoal",    passable:true,  slow:true },   // rocky rapids you can wade across
  pine:     { id:"pine",     passable:false, object:true, trunk:0.14 },
  spring:   { id:"spring",   passable:false, object:true }, // a resting spot
  door:     { id:"door",     passable:false, object:true }, // your doorway home
};

export function tileAt(map, col, row) {
  const r = Math.floor(row), c = Math.floor(col);
  if (r < 0 || r >= map.length || c < 0 || c >= map[0].length) return null;
  return map[r][c];
}
// (Dec 21) Shoalclaw can go into the water: while one is being moved, swimming(true) lets water count
// as passable for it (home.js sets it around that creature's step, then clears it)
let SWIM = false;
export const swimming = v => { SWIM = !!v; };
// (Dec 22) and a grown Ramtarug can wade: wading(set of shallow tiles) lets just those count
let WADE = null;
export const wading = set => { WADE = set || null; };
export function isPassable(map, col, row) {
  const t = tileAt(map, col, row);
  return !!(t && (TILES[t]?.passable || (t === "water" && (SWIM || (WADE && WADE.has(Math.floor(col) + "," + Math.floor(row)))))));
}

// Where you can walk (Dec 4): like isPassable, but a tree only blocks its trunk, a small circle
// at the bottom middle of its tile, so you can walk under the crowns and between trunks (pines,
// with thinner trunks, are easier to slip between). Creatures still keep to whole open tiles.
// ─── Spread-out trees (Dec 5) ─────────────────────────────────────────────────
// The tree art is big, so a tree only stands where it outranks every other tree within TREE_GAP
// tiles (each tree tile has a fixed random rank). In the wild the rest were turned into forest
// floor when the map was made; at home the rest show as thick undergrowth.
// A whole gap counts the square of tiles around the tree; an in-between one like 2.5 counts a
// circle with the area of a square that size, so it lands between the two whole gaps.
export const TREE_GAP = (() => { try { const v = new URLSearchParams(location.search).get("treegap"); return v != null ? Math.max(0, Math.min(4, +v || 0)) : 2.5; } catch { return 2.5; } })(); // (2.5 since Dec 6) // (?treegap=0 for every tree)
const treeRank = (x, y) => { let h = (x * 374761393 + y * 668265263 + 31 * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const isTreeTile = t => t === "tree" || t === "pine";
export function treeStands(map, c, r) {
  if (TREE_GAP <= 0) return true;
  const h = treeRank(c, r), round = TREE_GAP % 1 !== 0, R = (2 * TREE_GAP + 1) / Math.sqrt(Math.PI), G = round ? Math.ceil(R) : TREE_GAP;
  for (let dr = -G; dr <= G; dr++) for (let dc = -G; dc <= G; dc++) {
    if (!(dr || dc) || (round && dr * dr + dc * dc > R * R)) continue;
    if (isTreeTile(map[r + dr]?.[c + dc]) && treeRank(c + dc, r + dr) > h) return false;
  }
  return true;
}
export function isWalkable(map, col, row) {
  const t = tileAt(map, col, row);
  if (!t || !(TILES[t]?.passable || TILES[t]?.trunk)) return false;
  const c0 = Math.floor(col), r0 = Math.floor(row);
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
    const k = TILES[map[r]?.[c]]?.trunk;
    if (k && treeStands(map, c, r) && Math.hypot(col - (c + 0.5), (row - (r + 0.85)) * 1.6) < k) return false;
  }
  return true;
}
export function isFast(map, col, row) {
  const t = tileAt(map, col, row);
  return !!(t && TILES[t]?.fast);
}

export function isSlow(map, col, row) {
  const t = tileAt(map, col, row);
  return !!(t && TILES[t]?.slow);
}
export function isCover(map, col, row) {
  const t = tileAt(map, col, row);
  return !!(t && TILES[t]?.cover);
}
