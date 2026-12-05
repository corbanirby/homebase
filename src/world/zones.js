import { atlanta } from "./atlanta.js";

// ─── Zones of the shared world (decided Dec 4) ────────────────────────────────
// The map is split into zones by land type (a kudzu tangle, a stretch of tall grass,
// a hardwood forest…). Each tile gets a kind, the kinds are smoothed so zones have soft
// natural edges (rivers and creeks keep their own shape; a creek takes 2 tiles of bank
// with it), and each connected patch is a zone. Patches under MIN tiles join the
// neighbour they touch most, and big patches are cut into parts of about PART tiles.
// Every zone has a numbered name ("Hardwood forest 12"); only the plain name is shown.
// Later, when the map comes from real data, zones get real place names.
const KINDS = ["river", "creek", "kudzu", "granite", "clay", "pine", "forest", "tallgrass", "meadow"];
export const ZONE_NAMES = { meadow: "Open meadow", tallgrass: "Tall grass", forest: "Hardwood forest", pine: "Pine woods", kudzu: "Kudzu tangle", granite: "Granite outcrop", clay: "Red clay", creek: "Creek", river: "River" };
const R = 4, MIN = 80, SPLIT = 1000, PART = 750;
const K = Object.fromEntries(KINDS.map((k, i) => [k, i]));

function tileKind(t, b) {
  if (t === "water" || b === "river") return K.river;
  if (t === "creek" || t === "shoal" || b === "creek" || b === "shoal") return K.creek;
  if (t === "kudzu" || b === "kudzu") return K.kudzu;
  if (t === "granite" || b === "granite") return K.granite;
  if (b === "clay" || t === "clay") return K.clay;
  if (b === "pine" || t === "pine" || t === "needles") return K.pine;
  if (b === "forest" || t === "tree") return K.forest;
  if (t === "tallgrass") return K.tallgrass;
  return K.meadow;
}

let cached = null;
export function zones() {
  if (cached) return cached;
  const w = atlanta(), W = w.W, H = w.H, N = W * H;
  const raw = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) raw[y * W + x] = tileKind((w.rawTiles || w.tiles)[y][x], w.biome[y][x]);
  // 1) smooth: each tile takes the most common kind within R tiles (rivers and creeks keep their shape)
  const S = new Uint8Array(N), cnt = new Int32Array(KINDS.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k0 = raw[y * W + x];
    if (k0 === K.river || k0 === K.creek) { S[y * W + x] = k0; continue; }
    cnt.fill(0);
    for (let yy = Math.max(0, y - R); yy <= Math.min(H - 1, y + R); yy++) for (let xx = Math.max(0, x - R); xx <= Math.min(W - 1, x + R); xx++) { const k = raw[yy * W + xx]; if (k !== K.river) cnt[k]++; }
    let best = k0; for (let k = 0; k < KINDS.length; k++) if (cnt[k] > cnt[best]) best = k;
    S[y * W + x] = best;
  }
  // creek corridors: creek tiles plus 2 tiles of bank
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (raw[y * W + x] === K.creek)
    for (let yy = Math.max(0, y - 2); yy <= Math.min(H - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(W - 1, x + 2); xx++) if (S[yy * W + xx] !== K.river) S[yy * W + xx] = K.creek;
  // 2) connected patches; small ones join the neighbour they touch most
  const comps = () => {
    const id = new Int32Array(N).fill(-1), list = [];
    for (let i = 0; i < N; i++) {
      if (id[i] >= 0) continue;
      const k = S[i], cells = [i], q = [i]; id[i] = list.length;
      while (q.length) {
        const j = q.pop(), x = j % W, y = (j - x) / W;
        for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1])
          if (n >= 0 && id[n] < 0 && S[n] === k) { id[n] = list.length; q.push(n); cells.push(n); }
      }
      list.push({ kind: k, cells });
    }
    return { id, list };
  };
  let c;
  for (let it = 0; it < 6; it++) {
    c = comps(); let changed = 0;
    c.list.forEach((z, i) => {
      if (z.cells.length >= MIN) return;
      cnt.fill(0);
      for (const j of z.cells) { const x = j % W, y = (j - x) / W; for (const n of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, y > 0 ? j - W : -1, y < H - 1 ? j + W : -1]) if (n >= 0 && c.id[n] !== i) cnt[S[n]]++; }
      let best = -1; for (let k = 0; k < KINDS.length; k++) if (cnt[k] > 0 && (best < 0 || cnt[k] > cnt[best])) best = k;
      if (best >= 0) { for (const j of z.cells) S[j] = best; changed++; }
    });
    if (!changed) break;
  }
  c = comps();
  // 3) big patches are cut into parts (k-means on the tiles, seeded far apart so parts come out even)
  const grid = new Int16Array(N), parts = [];
  for (const z of c.list) {
    const n = z.cells.length, k = n > SPLIT ? Math.round(n / PART) : 1;
    if (k <= 1) { parts.push({ kind: z.kind, cells: z.cells }); continue; }
    const xy = z.cells.map(j => [j % W, Math.floor(j / W)]);
    const cx = xy.reduce((a, p) => a + p[0], 0) / n, cy = xy.reduce((a, p) => a + p[1], 0) / n;
    const seeds = [xy.reduce((b, p) => (p[0] - cx) ** 2 + (p[1] - cy) ** 2 > (b[0] - cx) ** 2 + (b[1] - cy) ** 2 ? p : b)];
    const dmin = xy.map(p => (p[0] - seeds[0][0]) ** 2 + (p[1] - seeds[0][1]) ** 2);
    while (seeds.length < k) {
      let bi = 0; for (let i = 1; i < n; i++) if (dmin[i] > dmin[bi]) bi = i;
      const s = xy[bi]; seeds.push(s);
      for (let i = 0; i < n; i++) dmin[i] = Math.min(dmin[i], (xy[i][0] - s[0]) ** 2 + (xy[i][1] - s[1]) ** 2);
    }
    let ctr = seeds.map(s => [...s]); const as = new Int32Array(n);
    for (let it = 0; it < 12; it++) {
      for (let i = 0; i < n; i++) { let b = 0, bd = Infinity; for (let m = 0; m < k; m++) { const d = (xy[i][0] - ctr[m][0]) ** 2 + (xy[i][1] - ctr[m][1]) ** 2; if (d < bd) { bd = d; b = m; } } as[i] = b; }
      const sum = ctr.map(() => [0, 0, 0]);
      for (let i = 0; i < n; i++) { sum[as[i]][0] += xy[i][0]; sum[as[i]][1] += xy[i][1]; sum[as[i]][2]++; }
      ctr = sum.map((s, m) => s[2] ? [s[0] / s[2], s[1] / s[2]] : ctr[m]);
    }
    const groups = ctr.map(() => []);
    for (let i = 0; i < n; i++) groups[as[i]].push(z.cells[i]);
    for (const g of groups) if (g.length) parts.push({ kind: z.kind, cells: g });
  }
  // 4) the zone list: numbered names, size, centre, land types inside, neighbours
  const num = {}, list = parts.map((p, i) => {
    const kind = KINDS[p.kind]; num[kind] = (num[kind] || 0) + 1;
    let sx = 0, sy = 0; const biomes = {};
    for (const j of p.cells) { const x = j % W, y = (j - x) / W; sx += x; sy += y; grid[j] = i; const b = w.biome[y][x]; biomes[b] = (biomes[b] || 0) + 1; }
    return { id: i, key: "z" + i, kind, name: `${ZONE_NAMES[kind]} ${num[kind]}`, display: ZONE_NAMES[kind], size: p.cells.length, cx: sx / p.cells.length + 0.5, cy: sy / p.cells.length + 0.5, biomes, nb: [] };
  });
  const nb = list.map(() => new Set());
  for (let j = 0; j < N; j++) { const x = j % W; if (x < W - 1 && grid[j + 1] !== grid[j]) { nb[grid[j]].add(grid[j + 1]); nb[grid[j + 1]].add(grid[j]); } if (j + W < N && grid[j + W] !== grid[j]) { nb[grid[j]].add(grid[j + W]); nb[grid[j + W]].add(grid[j]); } }
  list.forEach((z, i) => { z.nb = [...nb[i]].map(m => list[m].key); });
  const byKey = Object.fromEntries(list.map(z => [z.key, z]));
  return (cached = { grid, list, byKey, W, H });
}
// The zone a spot is in (its key, e.g. "z12")
export function zoneKey(col, row) {
  const z = zones(), x = Math.max(0, Math.min(z.W - 1, Math.floor(col))), y = Math.max(0, Math.min(z.H - 1, Math.floor(row)));
  return "z" + z.grid[y * z.W + x];
}
export const zoneOf = key => zones().byKey[key];
