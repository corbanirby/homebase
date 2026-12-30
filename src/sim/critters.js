// ─── Critters (Behavior stage, part 2; decided Nov 23) ───────────────────────
// Small animals that live as colonies on each homebase tile, like plants: they grow
// toward a cap set by the ground, spread to neighbouring tiles that suit them, and
// surface now and then so you can see them. Insect-eaters eat them. A colony eaten
// to zero is gone unless critters spread in from a neighbour; gone from the whole
// homebase means bringing more from the world in your critter jar.
// Colonies are stored per tile: state.critters = { "c,r": { worm: 12, snail: 3 } }.
import { COLS, ROWS } from "../config.js";
import { newId } from "../engine/ids.js";
import { SOILS } from "../world/land.js";

const H = 60 * 60 * 1000, DAY = 24 * H;
export const CRITTER_CAP = 20;     // most of one kind a tile can hold
export const PER_CRITTER = 0.05;   // fullness one critter gives (10 make a meal)
export const JAR_MAX = 100;   // (Dec 20: was 10; Dec 25: was 30)

const bell = (x, lo, mid, hi) => x <= lo || x >= hi ? 0 : x < mid ? (x - lo) / (mid - lo) : (hi - x) / (hi - mid);
const fert = cell => SOILS[cell.soil]?.fert ?? 0.3;

// What each kind needs, how fast it breeds (per day, when there's room), and what it does
export const CRITTERS = {
  worm:    { name: "Earthworm",   plural: "earthworms",  icon: "🪱", color: "#c77d7d", rate: 0.8, decay: true,
             fit: c => Math.min(1, fert(c) * 1.1) * bell(c.wet, 0.25, 0.6, 0.95) },
  beetle:  { name: "Leaf beetle", plural: "leaf beetles", icon: "🪲", color: "#3d5a3a", rate: 1.0, decay: true,
             fit: c => ([0.1, 0.25, 0.6, 1][c.veg] ?? 0) * bell(c.wet, 0.1, 0.45, 0.85) },
  // (Dec 28, Corban) snails also live on damp grass and under trees, not just marsh (was wet 0.42–1, peak 0.75)
  snail:   { name: "Snail",       plural: "snails",      icon: "🐌", color: "#b89a6a", rate: 0.8, pest: 0.002,
             fit: c => bell(c.wet, 0.25, 0.62, 1.01) * (c.veg >= 3 || c.wet >= 0.72 ? 1 : c.veg === 2 ? 0.8 : 0.6) },
  cricket: { name: "Cricket",     plural: "crickets",    icon: "🦗", color: "#7a6a3a", rate: 1.2, pest: 0.001,
             fit: c => ([0.1, 1, 1, 0.3][c.veg] ?? 0) * bell(c.wet, 0.08, 0.35, 0.68) * (c.temp >= 0.3 ? 1 : 0.3) },
  grub:    { name: "Grub",        plural: "grubs",       icon: "🐛", color: "#e8dcc0", rate: 0.6, stunt: 0.001,
             fit: c => ([0.1, 1, 0.8, 0.3][c.veg] ?? 0) * (c.soil === "rocky" ? 0 : 1) * bell(c.wet, 0.2, 0.5, 0.78) },
  ant:     { name: "Ant",         plural: "ants",        icon: "🐜", color: "#5a2a1a", rate: 1.2, bites: true,
             fit: c => bell(c.wet, -0.01, 0.2, 0.5) * ({ sandy: 1, poor: 0.8, mineral: 0.7, rocky: 0.6, rich: 0.4 }[c.soil] ?? 0.5) * (c.veg <= 1 ? 1 : 0.4) },
};
export const CRITTER_KINDS = Object.keys(CRITTERS);

// ─── Eggs in the ground (Dec 30, Corban: "the full version") ─────────────────────────────────────
// Each colony has adults (what gets eaten) and a store of eggs in the ground that nothing can eat
// (except a digging Clattershell). Adults lay into the store; eggs hatch over the kind's hatch time and
// join the adults if the tile has room; adults die of age. Tuned so an undisturbed tile gives about as
// many bugs a day as before (no easier to live off), but a tile eaten hard for ten days still has eggs
// and is nearly full again a week after the eating stops, instead of staying bare.
//   hatch: days for eggs to hatch · life: an adult's days · lay: eggs an adult lays a day
//   room: how many eggs a tile holds, times its room for adults
export const LIFE = {
  cricket: { hatch: 10, life: 30, lay: 16.4, room: 4 },
  worm:    { hatch: 21, life: 60, lay: 15.1, room: 6 },   // (cocoons)
  snail:   { hatch: 14, life: 60, lay: 10.3, room: 4 },
  beetle:  { hatch: 7,  life: 30, lay: 8.5, room: 3 },
  grub:    { hatch: 7,  life: 60, lay: 0, room: 6 },    // (eggs laid by leaf beetles: see BEETLE_CYCLE)
  ant:     { hatch: 7,  life: 30, lay: 11.9, room: 3 },   // (the queen's brood: only while some adults are left)
};
const EGG_LOSS = 0.03, EGG_LOSS_BAD = 0.2;
// (Dec 30, Corban) Grubs and leaf beetles are one animal: beetles lay eggs that hatch as grubs (about a week),
// grubs grow in the soil about a week and come up as beetles if there's room (8 in 10 make it), beetles live
// about a month. The eggs are kept as grub eggs. Per perfect tile: about 1.6 beetles a day or 10 grubs a day
// at most without running it down (before: 5 beetles, 3 grubs), so beetles are scarcer and grubs plentiful.
export const BEETLE_CYCLE = { lay: 24, room: 6, hatch: 7, grow: 7, make: 0.8, beetleLife: 30, grubLoss: 0.01 };   // eggs lost a day; on ground that no longer suits them

// ─── Hiding places (Dec 30, Corban) ──────────────────────────────────────────────────────────────
// Part of every colony is hidden in cover and out of reach: from about 10% on bare ground to 45% in thick
// cover, plus leaf litter under trees. Each kind hides its own way, and each eater finds them its own way.
const COVER = [0.1, 0.25, 0.45, 0.45];          // by how grown-over the tile is (bare, grass, tall, trees)
let coverLand = null;                            // the homebase land, for the hiding places (set when critters grow)
export function hiddenShare(k, cell, species) {
  if (!cell) return 0;
  let h;
  if (k === "ant") h = 0.8;                                            // mostly down in the nest
  else if (DEEP[k]) h = cell.veg >= 3 ? 0.1 : 0;                       // (underground already; a little leaf litter)
  else {
    h = COVER[cell.veg] ?? 0.1;
    if (cell.veg >= 3) h += 0.1;                                       // leaf litter under trees
    if (k === "snail" && cell.wet >= 0.6) h += 0.1;                    // under moss and wet plants
  }
  if (species === "clattershell") h *= 0.3;                            // digs them out, nests and all
  else if (species === "scuffinch" && cell.veg >= 3) h = Math.max(0, h - 0.15);   // a thrasher sweeps the litter aside
  else if (species === "flintback") h *= 1.3;                          // waits and watches: cover works well against it
  else if (species === "possumbra") h *= 0.8;                          // rummages
  return Math.min(0.85, h);
}
// (Dec 23, Corban) Earthworms and grubs live mostly underground. Only diggers (Clattershell, the
// armadillo) reach all of them; everyone else gets the share near the surface. Worms come up at
// night and at dawn (as real ones do); grubs stay down in the roots, a few under the leaf litter.
export const DEEP = { worm: true, grub: true };
export const DIGGERS = new Set(["clattershell"]);
let hourCache = { at: -1e15, h: 12 };
const homeHour = now => {
  if (Math.abs(now - hourCache.at) > 60000) hourCache = { at: now, h: +new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(now) };
  return hourCache.h;
};
export function surfaceShare(k, now = Date.now()) {
  if (!DEEP[k]) return 1;
  if (k === "grub") return 0.2;   // (Dec 30, Corban: twice as many near the surface, now grubs turn into beetles)
  const h = homeHour(now);
  return h >= 20 || h < 5 ? 0.45 : h < 8 ? 0.35 : 0.15;
}
// What share of each kind this species can get at: k => 0..1
// (Dec 26, Corban) Where a Clattershell has just dug, worms and grubs stay turned up for two hours
// (most of them in reach of everyone). Kept only while the game runs.
export const DUG = new Map();   // "col,row" -> until (real ms)
export const DUG_MS = 2 * 3600000;
const cellOf = key => { if (!coverLand || key == null) return null; const [c, r] = String(key).split(",").map(Number); return coverLand.cells[r]?.[c]; };
export const reachOf = (species, now = Date.now()) => DIGGERS.has(species) ? ((k, key) => 1 - hiddenShare(k, cellOf(key), species))
  : ((k, key) => { const s = surfaceShare(k, now), d = DEEP[k] && key != null && (DUG.get(key) || 0) > now ? Math.max(s, 0.8) : s; return d * (1 - hiddenShare(k, cellOf(key), species)); });
export const critterName = (k, n = 1) => n === 1 ? CRITTERS[k]?.name.toLowerCase() : CRITTERS[k]?.plural;
const usable = cell => cell && !cell.water && !cell.edge && !cell.mother;
export const critterFit = (k, cell) => usable(cell) ? Math.max(0, Math.min(1, CRITTERS[k].fit(cell))) : 0;
export const keyOf = (c, r) => c + "," + r;

// How much room a tile has for a kind: its fit, and for decay-eaters the dead leaves and
// remains there, for plant pests the plants there
function capFor(k, cell, decay, plantsHere) {
  const d = CRITTERS[k];
  let cap = CRITTER_CAP * critterFit(k, cell);
  if (d.decay) cap *= 0.4 + 0.6 * Math.min(1, decay);
  if (d.pest || d.stunt) cap *= 0.4 + 0.6 * Math.min(1, plantsHere / 2 + (cell.veg >= 2 ? 0.5 : 0));
  return cap;
}

// A new homebase (or an older save) starts with a thin natural set: a few colonies of
// earthworms, crickets and snails on ground that suits them. Leaf beetles, grubs and ants
// (and anything that dies out) you bring from the world in your critter jar.
export const NATIVE_CRITTERS = ["worm", "cricket", "snail"];
export function seedCritters(land, rnd = Math.random) {
  const out = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cell = land.cells[r]?.[c]; if (!usable(cell)) continue;
    for (const k of NATIVE_CRITTERS) {
      const f = critterFit(k, cell);
      if (f > 0.5 && rnd() < 0.08) (out[keyOf(c, r)] ||= {})[k] = Math.round(CRITTER_CAP * f * 0.4);
    }
  }
  return out;
}

// Time passes: colonies breed toward their cap, crowded ones spread, pests eat plants,
// worms help them grow. Works in slices of up to an hour. Returns colonies and plants.
const SPREAD_DAY = 0.2, NB8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function growCritters(colonies, land, plants, remains, ms, eggs = {}) {
  coverLand = land;
  if (!colonies || ms <= 0) return { colonies: colonies || {}, plants, eggs: eggs || {} };
  if (ms > H) {
    let left = ms, col = colonies, pl = plants, eg = eggs || {};
    while (left > 0) { const r = growCritters(col, land, pl, remains, Math.min(H, left), eg); col = r.colonies; pl = r.plants; eg = r.eggs; left -= H; }
    return { colonies: col, plants: pl, eggs: eg };
  }
  eggs = eggs || {};
  const days = ms / DAY;
  const byTile = new Map();
  for (const p of plants) if (!p.dead) { const k = keyOf(Math.floor(p.col), Math.floor(p.row)); (byTile.get(k) || byTile.set(k, []).get(k)).push(p); }
  const remainsNear = new Set();
  for (const rm of remains || []) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) remainsNear.add(keyOf(Math.floor(rm.col) + dc, Math.floor(rm.row) + dr));
  const next = {}, moves = [], nextEggs = {};
  const plantChange = new Map(); // plant id -> energy change
  // (tiles with adults, and tiles with only eggs left)
  const keys = new Set([...Object.keys(colonies), ...Object.keys(eggs)]);
  for (const key of keys) {
    const col = colonies[key] || {}, eg = eggs[key] || {};
    const [c, r] = key.split(",").map(Number), cell = land.cells[r]?.[c];
    if (!usable(cell)) continue;
    const here = byTile.get(key) || [];
    const decay = ([0.15, 0.35, 0.6, 1][cell.veg] ?? 0.3) + (remainsNear.has(key) ? 0.6 : 0);
    const out = {}, outEggs = {};
    // (spreading to neighbouring tiles, and what they do to the plants here)
    function spreadAndFeed(k, n) {
        // (Dec 28, Corban) They spread out as they grow, in proportion to how many are here (like leaf
        // beetles between Kudzoon): about a fifth of a tile's bugs a day wander to the neighbouring tiles
        // that suit them, split between those. An emptied tile fills back in from its neighbours; an area
        // eaten bare stays bare until they reach it.
        // (whole bugs move, one at a time: the expected number this step, rounded by chance)
        const exp = n * SPREAD_DAY * days; let go = Math.floor(exp) + (Math.random() < exp % 1 ? 1 : 0);
        if (go > 0 && out[k] >= 1.5) {
          const to = NB8.map(([dc, dr]) => [c + dc, r + dr]).filter(([nc, nr]) => critterFit(k, land.cells[nr]?.[nc]) > 0.2);
          go = Math.min(go, Math.floor(out[k] - 0.5));
          if (to.length) for (let i = 0; i < go; i++) { const [nc, nr] = to[Math.floor(Math.random() * to.length)]; out[k] -= 1; moves.push([keyOf(nc, nr), k, 1]); }
        }
        // What they do to the plants on their tile
        const d = CRITTERS[k];
        for (const p of here) {
          let e = 0;
          if (d.pest) e -= d.pest * n * (ms / H);                       // snails and crickets eat it
          if (d.stunt && p.stage < 3) e -= d.stunt * n * (ms / H);      // grubs eat roots of growing plants
          if (k === "worm") e += 0.0004 * n * (ms / H);                 // worms help it grow
          if (e) plantChange.set(p.id, (plantChange.get(p.id) || 0) + e);
        }
    }
    // Leaf beetles and grubs together (one life cycle)
    let joint = null;
    if (col.beetle || col.grub || eg.grub || eg.beetle) {
      const Y = BEETLE_CYCLE, capB = capFor("beetle", cell, decay, here.length), capG = capFor("grub", cell, decay, here.length);
      let B = col.beetle || 0, G = col.grub || 0, E = (eg.grub || 0) + (eg.beetle || 0);   // (older beetle eggs hatch as grubs now)
      const steps = Math.max(1, Math.ceil(days / 0.05)), dd = days / steps, Er = Math.max(1, capG * Y.room);
      for (let i = 0; i < steps; i++) {
        const hatch = E / Y.hatch, grown = G / Y.grow;
        const dE = (capG > 0.5 ? Y.lay * B * Math.max(0, 1 - E / Er) : 0) - hatch - E * (capG > 0.5 ? EGG_LOSS : EGG_LOSS_BAD);
        const dG = (capG > 0.5 ? hatch * Math.max(0, 1 - G / capG) : 0) - grown - G * Y.grubLoss - (capG > 0.5 ? 0 : G);
        const dB = (capB > 0.5 ? grown * Y.make * Math.max(0, 1 - B / capB) : 0) - B / Y.beetleLife - (capB > 0.5 ? 0 : B);
        E = Math.max(0, E + dE * dd); G = Math.max(0, G + dG * dd); B = Math.max(0, B + dB * dd);
      }
      joint = { beetle: Math.min(CRITTER_CAP, B), grub: Math.min(CRITTER_CAP, G) };
      if (E >= 0.5) outEggs.grub = E;
    }
    for (const k of new Set([...Object.keys(col), ...Object.keys(eg), ...(joint ? ["beetle", "grub"] : [])])) {
      if (!CRITTERS[k]) continue;
      if (joint && (k === "beetle" || k === "grub")) {
        // (a few hatchlings at a time: kept while there are eggs or grubs behind them, so an emptied tile refills)
        const n = joint[k], feeding = k === "grub" ? (outEggs.grub || 0) >= 0.5 : joint.grub >= 0.5 || (outEggs.grub || 0) >= 0.5;
        if (n < 0.5 && !(feeding && n > 0)) continue; out[k] = n;
        spreadAndFeed(k, n); continue;
      }
      const n0 = col[k] || 0, e0 = eg[k] || 0;
      if (n0 <= 0 && e0 <= 0) continue;
      const cap = capFor(k, cell, decay, here.length), L = LIFE[k];
      // (Dec 30) Eggs hatch into adults (if there's room), adults lay eggs and die of age. On ground that
      // can't hold them any more, adults die back and the eggs spoil faster.
      let n = n0, e = e0;
      const steps = Math.max(1, Math.ceil(days / 0.05)), dd = days / steps;
      for (let i = 0; i < steps; i++) {
        const hatch = e / L.hatch, E = Math.max(1, cap * L.room);
        const dn = cap > 0.5 ? hatch * Math.max(0, 1 - n / cap) - n / L.life : -n;
        const de = (cap > 0.5 ? L.lay * n * Math.max(0, 1 - e / E) : 0) - hatch - e * (cap > 0.5 ? EGG_LOSS : EGG_LOSS_BAD);
        n = Math.max(0, n + dn * dd); e = Math.max(0, e + de * dd);
      }
      n = Math.min(CRITTER_CAP, n);
      if (e >= 0.5) outEggs[k] = e;
      // no adults here (eggs may still hatch); a part-grown few are kept while eggs remain, or an emptied tile
      // would never refill (Dec 30 fix: each step only hatches a fraction of a bug)
      if (n < 0.5 && !(e >= 0.5 && n > 0)) continue;
      out[k] = n;
      spreadAndFeed(k, n);
    }
    if (Object.keys(out).length) next[key] = out;
    if (Object.keys(outEggs).length) nextEggs[key] = outEggs;
  }
  for (const [key, k, m] of moves) { const t = (next[key] ||= {}); t[k] = Math.min(CRITTER_CAP, (t[k] || 0) + m); }
  const newPlants = plantChange.size ? plants.map(p => {
    const e = plantChange.get(p.id); if (!e) return p;
    return { ...p, energy: Math.max(0, Math.min(1, (p.energy ?? 0) + e)) };
  }) : plants;
  return { colonies: next, plants: newPlants, eggs: nextEggs };
}

// (Dec 30) A Clattershell rooting for bugs digs up some eggs too: a tenth of the eggs of the kinds it eats on
// the tile, a bite's worth at most, each worth a fifth of a bug. Returns the eggs left and how full it got.
export function digEggs(eggs, key, kinds, fullness) {
  const eg = eggs?.[key]; if (!eg) return { eggs, gained: 0 };
  const left = { ...eg }; let got = 0;
  for (const k of kinds) if (left[k]) { const t = Math.min(left[k] * 0.1, 15); left[k] -= t; got += t; if (left[k] < 0.5) delete left[k]; }
  const gained = Math.min(Math.max(0, 0.98 - fullness), got * PER_CRITTER * 0.2);
  const out = { ...eggs }; if (Object.keys(left).length) out[key] = left; else delete out[key];
  return { eggs: out, gained };
}
// Eggs for colonies that have none yet (saves from before eggs): about what their adults would have laid
export function seedEggs(colonies) {
  const out = {};
  for (const [key, col] of Object.entries(colonies || {})) { const o = {}; for (const [k, n] of Object.entries(col)) if (LIFE[k] && n > 0) { const e = k === "beetle" ? "grub" : k; o[e] = (o[e] || 0) + n * 3; } if (Object.keys(o).length) out[key] = o; }   // (beetle eggs hatch as grubs)
  return out;
}

// Eat a meal from a tile's colonies: up to what fills it (10 critters = a meal).
// Takes from the kinds it eats, the most plentiful first.
export function eatCritters(colonies, key, kinds, fullness, cap = 0.98, reach = () => 1) {
  const col = colonies[key]; if (!col) return { colonies, gained: 0, eaten: 0 };
  let want = Math.floor((cap - fullness) / PER_CRITTER), eaten = 0;
  const left = { ...col }, can = k => Math.floor((left[k] || 0) * reach(k, key));   // (the ones it can get at)
  for (const k of kinds.filter(k => can(k) >= 1).sort((a, b) => can(b) - can(a))) {
    const take = Math.min(want, can(k)); left[k] -= take; want -= take; eaten += take; if (left[k] < 1) delete left[k];   // (eaten out: gone from this tile)
    if (left[k] < 0.5) delete left[k];
    if (want <= 0) break;
  }
  const next = { ...colonies };
  if (Object.keys(left).length) next[key] = left; else delete next[key];
  return { colonies: next, gained: eaten * PER_CRITTER, eaten };
}
// How many of these kinds a tile has
export const countOn = (colonies, key, kinds, reach = () => 1) => kinds.reduce((t, k) => t + Math.floor((colonies?.[key]?.[k] || 0) * reach(k, key)), 0);

// Surfacing: a few at a time come up where colonies are, wander a little, and go back down.
// Each lives about 10–20 seconds. `rate` is the chance per critter per second.
export const SURFACE_MAX = 10;
export function surfaceStep(colonies, surfaced, clock, dtMs) {
  let list = (surfaced || []).filter(s => s.until > clock).map(s => ({ ...s, col: s.col + s.dx * dtMs / 1000, row: s.row + s.dy * dtMs / 1000 }));
  if (list.length < SURFACE_MAX) {
    const secs = dtMs / 1000;
    for (const [key, col] of Object.entries(colonies || {})) {
      for (const [k, n] of Object.entries(col)) {
        if (Math.random() < n * 0.0006 * secs && list.length < SURFACE_MAX) {
          const [c, r] = key.split(",").map(Number), a = Math.random() * Math.PI * 2, sp = 0.05 + Math.random() * 0.1;
          list.push({ id: newId(), kind: k, col: c + 0.2 + Math.random() * 0.6, row: r + 0.3 + Math.random() * 0.6, dx: Math.cos(a) * sp, dy: Math.sin(a) * sp * 0.5, tile: key, until: clock + (10 + Math.random() * 10) * 1000 });
        }
      }
    }
  }
  return list;
}

// ─── Out in Atlanta: which critters turn up on each land type ────────────────
export const ATL_CRITTERS = {
  forest: ["beetle", "worm", "snail"], meadow: ["cricket", "grub", "ant"], kudzu: ["beetle", "snail", "cricket"],
  clay: ["ant", "cricket"], pine: ["ant", "beetle"], granite: ["ant"], creek: ["snail", "worm"],
  shoal: ["snail"], river: ["snail"],
};
// Now and then one surfaces near you on suitable land (no colonies tracked out there)
export function surfaceOutside(surfaced, player, biomeAt, clock, dtMs) {
  let list = (surfaced || []).filter(s => s.until > clock).map(s => ({ ...s, col: s.col + s.dx * dtMs / 1000, row: s.row + s.dy * dtMs / 1000 }));
  if (list.length < 6 && Math.random() < 0.3 * dtMs / 1000) {
    const a = Math.random() * Math.PI * 2, d = 2 + Math.random() * 5;
    const col = player.col + Math.cos(a) * d, row = player.row + Math.sin(a) * d * 0.7;
    const kinds = ATL_CRITTERS[biomeAt(Math.floor(col), Math.floor(row))];
    if (kinds) {
      const k = kinds[Math.floor(Math.random() * kinds.length)], b = Math.random() * Math.PI * 2, sp = 0.05 + Math.random() * 0.1;
      list.push({ id: newId(), kind: k, col, row, dx: Math.cos(b) * sp, dy: Math.sin(b) * sp * 0.5, until: clock + (12 + Math.random() * 10) * 1000 });
    }
  }
  return list;
}
export const jarCount = jar => Object.values(jar || {}).reduce((t, n) => t + n, 0);
