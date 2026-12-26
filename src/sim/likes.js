// ─── Where each creature likes to be (decided Dec 2) ──────────────────────────
// Every species likes certain ground at home, on top of the wetness that suits it.
// A creature looks around for the spot it likes best, remembers it as its favourite,
// and mostly stays there: resting nearly still, now and then shifting a step or
// pottering a little. When it's hungry it leaves to eat, then goes back. If its spot
// stops suiting it (planted over, cut, flooded, crowded) it looks for a new one.
// Out in Atlanta, wild creatures drift toward the land their kind likes.
import { bodyRadius } from "./movement.js";
import { sky } from "../world/sky.js";
const WADERS = new Set(["ramtarug"]);
import { COLS, ROWS } from "../config.js";
import { isPassable } from "../world/tiles.js";
import { SPECIES, lifeStage } from "../creatures/species.jsx";
import { habitatFit } from "../creatures/resident.js";
import { SOILS } from "../world/land.js";

const clamp01 = x => Math.max(0, Math.min(1, x));

// How far each tile is from open water (cached per land; water rarely changes)
const waterCache = new WeakMap();
function waterDist(land) {
  let e = waterCache.get(land);
  if (e && e.n === landWaterCount(land)) return e.dist;
  const dist = [], q = [];
  for (let r = 0; r < ROWS; r++) { dist.push(new Array(COLS).fill(99)); for (let c = 0; c < COLS; c++) if (land.cells[r][c].water) { dist[r][c] = 0; q.push([c, r]); } }
  for (let i = 0; i < q.length; i++) {
    const [c, r] = q[i];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c + dc, y = r + dr; if (x >= 0 && y >= 0 && x < COLS && y < ROWS && dist[y][x] > dist[r][c] + 1) { dist[y][x] = dist[r][c] + 1; q.push([x, y]); } }
  }
  waterCache.set(land, { n: landWaterCount(land), dist });
  return dist;
}
function landWaterCount(land) { let n = 0; for (const row of land.cells) for (const c of row) if (c.water) n++; return n; }

const motherCache = new WeakMap();
function motherOf(land) {
  if (motherCache.has(land)) return motherCache.get(land);
  let at = null; land.cells.forEach((row, r) => row.forEach((cell, c) => { if (cell.mother) at = [c, r]; }));
  motherCache.set(land, at); return at;
}
// Grown plants by tile
function plantMap(plants) {
  const m = new Map();
  for (const p of plants || []) {
    if (p.dead || p._critter || p._remains || (p.stage ?? 3) < 2) continue;
    const k = Math.floor(p.col) + "," + Math.floor(p.row);
    (m.get(k) || m.set(k, new Set()).get(k)).add(p.species);
  }
  return m;
}
const near = (pm, c, r, kinds, rad = 1) => { for (let y = r - rad; y <= r + rad; y++) for (let x = c - rad; x <= c + rad; x++) { const s = pm.get(x + "," + y); if (s && kinds.some(k => s.has(k))) return true; } return false; };

// What a tile offers, each 0..1
function features(land, pm, wd, c, r) {
  const cell = land.cells[r]?.[c]; if (!cell) return null;
  const d = wd[r][c], trees = cell.veg >= 3 || near(pm, c, r, ["oak", "pine"], 0), treesNear = trees || near(pm, c, r, ["oak", "pine"], 1) || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => (land.cells[r + dr]?.[c + dc]?.veg ?? 0) >= 3);
  const tallNear = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => (land.cells[r + dr]?.[c + dc]?.veg ?? 0) >= 2);
  const m = motherOf(land), mother = m ? Math.hypot(m[0] - c, m[1] - r) : 12;
  return {
    nearWater: d <= 1 ? 1 : d <= 3 ? 0.6 : d <= 5 ? 0.3 : 0,
    waterEdge: d === 1 ? 1 : d === 2 ? 0.3 : 0,
    trees: trees ? 1 : treesNear ? 0.5 : 0,
    shade: cell.veg >= 3 || trees ? 1 : treesNear ? 0.4 : 0,
    pine: near(pm, c, r, ["pine"], 1) ? 1 : 0,
    tall: cell.veg === 2 ? 1 : 0,
    open: cell.veg <= 1 ? 1 : 0,
    rock: cell.soil === "rocky" || cell.soil === "mineral" ? 1 : 0,
    soft: cell.soil === "sandy" ? 1 : cell.soil === "rich" ? 0.6 : cell.soil === "poor" ? 0.4 : 0,
    bank: cell.soil === "sandy" || cell.soil === "rocky" ? 1 : 0.3,
    rich: cell.soil === "rich" ? 1 : 0,
    fert: clamp01((SOILS[cell.soil]?.fert ?? 0.3) / 0.9),
    sun: cell.veg >= 3 || trees ? 0 : treesNear ? 0.6 : 1,
    warm: clamp01((cell.temp - 0.4) / 0.4) * (cell.veg >= 3 || trees ? 0.3 : 1),
    dry: clamp01(1 - cell.wet * 1.4),
    kudzu: near(pm, c, r, ["kudzu"], 1) ? 1 : 0,
    flowers: near(pm, c, r, ["wildflower"], 1) ? 1 : 0,
    algae: near(pm, c, r, ["algae"], 1) ? 1 : 0,
    reeds: cell.veg === 2 || near(pm, c, r, ["cattail", "bogmoss"], 1) ? 1 : 0,
    edge: (cell.veg <= 1 && (tallNear || treesNear)) || (cell.veg >= 2 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => (land.cells[r + dr]?.[c + dc]?.veg ?? 3) <= 1)) ? 1 : 0,
    quiet: clamp01((mother - 5) / 8),
  };
}

// Each species' likes: feature weights (they add to 1). Glimmerwick changes with its stage.
export const LIKES = {
  ramtarug:     { text: "wet ground with reeds, near water", w: { reeds: 0.5, nearWater: 0.5 } },
  kudzoon:      { text: "rich soil in open sun, and kudzu", w: { fert: 0.4, sun: 0.3, kudzu: 0.3 } }, // (Dec 3: what it feeds on)
  thrummet:     { text: "trees and shade", w: { trees: 0.6, shade: 0.4 } },
  scuffinch:    { text: "meadow and tall grass, wildflowers, open ground", w: { tall: 0.4, flowers: 0.3, open: 0.3 } },
  flintback:    { text: "bare rock and stony ground, warm and dry", w: { rock: 0.5, warm: 0.3, dry: 0.2 } },
  shoalclaw:    { text: "the water's edge, sandy or rocky banks, algae", w: { waterEdge: 0.6, bank: 0.2, algae: 0.2 } },
  glimmerwick:  { text: "tall grass and tree edges near water", w: { tall: 0.4, edge: 0.3, nearWater: 0.3 },
    baby: { text: "damp, shaded ground under trees near water", w: { shade: 0.5, nearWater: 0.3, rich: 0.2 } } },
  possumbra:    { text: "cover: trees, pines and kudzu", w: { trees: 0.5, kudzu: 0.3, pine: 0.2 } },
  clattershell: { text: "soft soil to dig in, and pines", w: { soft: 0.6, pine: 0.4 } },
  duskhowl:     { text: "edges where cover meets open ground, away from the busy middle", w: { edge: 0.6, quiet: 0.4 } },
};
export function likesOf(c) { const L = LIKES[c.species]; if (!L) return null; const st = lifeStage(c).id; return L[st] || L; }

// How much it likes a tile: half the wetness that suits it, half its likes (0..1)
export function likeAt(c, land, plants, col, row, ctx = null) {
  const r = Math.floor(row), cc = Math.floor(col), cell = land?.cells[r]?.[cc];
  if (!cell) return 0;
  // (Dec 22) a grown Ramtarug likes standing in the shallows on a hot afternoon, and by algae
  if (cell.water) {
    if (!cell.shallow || !WADERS.has(c.species) || lifeStage(c).id === "baby") return 0;
    const f = features(land, ctx?.pm || plantMap(plants), ctx?.wd || waterDist(land), cc, r);
    return clamp01(0.3 + 0.65 * (ctx?.heat ?? 0) + 0.25 * f.algae);
  }
  const L = likesOf(c), wet = habitatFit(c, cell);
  if (!L) return wet;
  const f = features(land, ctx?.pm || plantMap(plants), ctx?.wd || waterDist(land), cc, r);
  let s = 0; for (const [k, w] of Object.entries(L.w)) s += w * (f[k] || 0);
  return clamp01(0.5 * wet + 0.5 * s);
}
export function likeWord(v) { return v >= 0.75 ? "Loves it here" : v >= 0.5 ? "Likes it here" : v >= 0.3 ? "It'll do" : "Doesn't like it here"; }

// Look around (6 tiles) for the best spot: how much it likes it, less for crowding,
// a long walk, or an ant nest; a creature with a mate likes being near it
export const SPOT_RADIUS = 6;
export function findSpot(c, land, plants, map, others, critters, ctx, avoid = null, radius = SPOT_RADIUS) {
  // (only tiles it can walk to: a short search out over the ground, which also gives the way there)
  const c0 = Math.floor(c.col), r0 = Math.floor(c.row), mate = c.mateId != null ? others.find(o => o.id === c.mateId) : null;
  // Grown up, it leaves home (part 8, Dec 7): it settles away from its parents (and they from it)
  const st = lifeStage(c).id, grown = st === "adult" || st === "elder";
  const kin = grown ? others.filter(o => !o.isEgg && o.id !== c.mateId && ((o.id === c.motherId || o.id === c.fatherId) || ((o.motherId === c.id || o.fatherId === c.id) && ["adult", "elder"].includes(lifeStage(o).id)))) : [];
  const prev = new Map([[c0 + "," + r0, null]]), steps = new Map([[c0 + "," + r0, 0]]), queue = [[c0, r0]];
  let best = null;
  for (let qi = 0; qi < queue.length; qi++) {
    const [cc, r] = queue[qi], k = cc + "," + r, n = steps.get(k);
    let s = likeAt(c, land, plants, cc, r, ctx);
    // (Dec 22) passes over places already taken: others resting there or heading there, more for big ones
    let crowd = 0;
    for (const o of others) { if (o.id === c.id || o.isEgg || o.air || o.perch) continue; const w = Math.min(2, bodyRadius(o) / 0.6), near = (x, y) => Math.abs(x - cc) <= 1 && Math.abs(y - r) <= 1; const here = (o.spot && near(o.spot.col, o.spot.row)) || (!o.spot && near(Math.floor(o.col), Math.floor(o.row))); if (here) { const t = c.ties?.[o.id] ?? 0; crowd += t >= 8 ? -0.6 : t <= -6 ? 2 * w : w; } /* (Dec 26: beside a friend is good, near a rival bad) */ /* where it is headed, or where it stands */ }
    s -= crowd * 0.25 + n * 0.006;
    if ((critters?.[k]?.ant || 0) >= 8) s -= 0.5;
    if (mate) s += Math.max(0, 0.1 - Math.hypot(mate.col - cc, mate.row - r) * 0.02);
    for (const k of kin) { const kd = Math.hypot((k.spot ? k.spot.col : k.col) - cc, (k.spot ? k.spot.row : k.row) - r); if (kd < 5) s -= 0.4 * (1 - kd / 5); }
    s += Math.random() * 0.04;
    if (!best || s > best.s) best = { col: cc, row: r, s, k };
    if (n >= radius + 3) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cc + dx, ny = r + dy, nk = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || prev.has(nk) || nk === avoid || Math.hypot(nx - c0, ny - r0) > radius || !isPassable(map, nx + 0.5, ny + 0.5)) continue;
      prev.set(nk, k); steps.set(nk, n + 1); queue.push([nx, ny]);
    }
  }
  if (best) { const path = []; let cur = best.k; while (cur) { path.unshift(cur.split(",").map(Number)); cur = prev.get(cur); } best.path = path.slice(1); }
  return best;
}
// The way to a spot it already has (null if it can't get there from here)
export function pathToSpot(c, spot, map, avoid = null) {
  const c0 = Math.floor(c.col), r0 = Math.floor(c.row), goal = spot.col + "," + spot.row;
  const prev = new Map([[c0 + "," + r0, null]]), queue = [[c0, r0]];
  for (let qi = 0; qi < queue.length && qi < 900; qi++) {
    const [x, y] = queue[qi], k = x + "," + y;
    if (k === goal) { const path = []; let cur = k; while (cur) { path.unshift(cur.split(",").map(Number)); cur = prev.get(cur); } return path.slice(1); }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || prev.has(nk) || (nk === avoid && nk !== goal) || !isPassable(map, nx + 0.5, ny + 0.5)) continue;
      prev.set(nk, k); queue.push([nx, ny]);
    }
  }
  return null;
}
export function spotContext(land, plants, now = Date.now()) { return { pm: plantMap(plants), wd: waterDist(land), heat: heatAt(land, now) }; }
// (Dec 22) How hot the afternoon is (0..1): high sun, a warm climate, more after noon
let heatCache = { at: 0, v: 0, temp: null };
function heatAt(land, now) {
  const t = land.climate?.temp ?? 0.65;
  if (Math.abs(now - heatCache.at) < 20000 && heatCache.temp === t) return heatCache.v;
  heatCache = { at: now, temp: t, v: heatCalc(land, now) }; return heatCache.v;
}
function heatCalc(land, now) {
  const sk = sky("home", now), hr = +new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(now);
  return clamp01((sk.sun - 25) / 20) * clamp01(((land.climate?.temp ?? 0.65) - 0.45) / 0.3) * (hr >= 12 && hr < 19 ? 1 : 0.4);
}

// ─── In the wild: a step toward land its kind likes ──────────────────────────
// Looks a few tiles around for the land its species is most often found on.
export function wildLikedDir(c, biomeAt, tierOf, map, rad = 5) {
  const c0 = Math.floor(c.col), r0 = Math.floor(c.row);
  let best = null;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, d = 1.5 + Math.random() * rad, x = Math.floor(c0 + Math.cos(a) * d), y = Math.floor(r0 + Math.sin(a) * d);
    if (!isPassable(map, x + 0.5, y + 0.5)) continue;
    const s = tierOf(biomeAt(x, y)) + Math.random() * 0.05;
    if (!best || s > best.s) best = { x: x + 0.5, y: y + 0.5, s };
  }
  const here = tierOf(biomeAt(c0, r0));
  return best && best.s > here + 0.05 ? best : null;
}
