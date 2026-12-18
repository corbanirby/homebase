// ─── Briars, shrubs and forest-floor plants (Dec 17) ──────────────────────────
// Drawn from the ground cover on each tile (ground.js): briars and shrubs (Sb) as blackberry brambles and sumac
// clumps, forest-floor plants (Uf) as ferns where it's moist and dogwood or holly where it's not. How many stand on
// a tile follows how thick that layer is; where they stand is fixed per tile, so they don't jump around as it grows.
// Each kind comes in a few variants of procedural pixel art.
import { ground } from "./ground.js";

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const VARIANTS = 5;
const KINDS = {
  //            width, height, leaf colours (dark → light), stem colour
  briar:   { w: 30, h: 18, leaf: ["#203a1c", "#2f5226", "#43692f", "#5c8538"], stem: "#6b2f3a", canes: true },
  sumac:   { w: 24, h: 26, leaf: ["#294a20", "#3c6a2a", "#5a8a34", "#7aa646"], stem: "#5a4630" },
  dogwood: { w: 26, h: 34, leaf: ["#1f3a24", "#2d5232", "#3f6c3e", "#58864c"], stem: "#4d3d2c", tree: true },
  holly:   { w: 18, h: 26, leaf: ["#132a1c", "#1c3d27", "#285233", "#3a6a44"], stem: "#3e3226", pointy: true },
  fern:    { w: 22, h: 12, leaf: ["#2c5a2a", "#3f7a34", "#5a9a42", "#7cb854"], stem: "#3f6a2c", fronds: true },
};
const cache = new Map();

function makeArt(kind, v) {
  const K = KINDS[kind], r = rng((kind.length * 7919 + v * 104729) | 0);
  const W = K.w + 4, H = K.h + 4, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), im = g.createImageData(W, H), d = im.data, pal = K.leaf.map(hex), stem = hex(K.stem);
  const put = (x, y, c, a = 255) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = a; };
  const base = H - 3, cx = W / 2;
  // a soft shadow on the ground
  for (let x = 0; x < W; x++) for (let y = base - 2; y <= base + 2; y++) { const u = (x - cx) / (W * 0.45), q = (y - base) / 2.2; if (u * u + q * q < 1) put(x, y, [20, 30, 14], 70); }
  if (K.fronds) {                                   // a fern: fronds arching out from the middle
    for (let f = 0; f < 7; f++) { const a = Math.PI * (0.12 + 0.76 * f / 6) + (r() - 0.5) * 0.2, len = K.w * (0.35 + r() * 0.2);
      for (let t = 0; t < 1; t += 0.04) { const x = cx + Math.cos(a) * len * t * 1.3, y = base - Math.sin(a) * len * t * 0.9 + t * t * 5;
        put(x, y, pal[1]); if (t > 0.15) { put(x + 1, y - 1, pal[(t * 9 | 0) % 2 ? 2 : 3]); put(x - 1, y + 1, pal[2]); } } }
  } else {
    if (K.tree) for (let y = base; y > base - K.h * 0.45; y--) put(cx + Math.sin(y * 0.4) * 0.5, y, stem);   // a little trunk
    if (K.canes) for (let c = 0; c < 6; c++) { const a = Math.PI * (0.1 + 0.8 * r()), len = K.w * (0.35 + r() * 0.25);
      for (let t = 0; t < 1; t += 0.03) put(cx + Math.cos(a) * len * t * 1.4, base - Math.sin(a) * len * t * 0.9 + t * t * 9, stem); }
    // leaf clumps: overlapping blobs, lit from above-left
    const blobs = [], n = K.tree ? 5 : 6;
    for (let k = 0; k < n; k++) blobs.push({ x: cx + (r() - 0.5) * K.w * 0.6, y: base - K.h * (K.tree ? 0.55 + r() * 0.3 : 0.25 + r() * 0.4), rx: K.w * (0.18 + r() * 0.12), ry: K.h * (K.tree ? 0.16 : 0.2) + r() * 3 });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let best = -1, bu = 0, bv = 0;
      for (const b of blobs) { const u = (x - b.x) / b.rx, v = (y - b.y) / b.ry, dd = u * u + v * v; if (dd < 1 && (best < 0 || b.y > blobs[best].y)) { best = blobs.indexOf(b); bu = u; bv = v; } }
      if (best < 0) continue;
      const nz = Math.sqrt(Math.max(0, 1 - bu * bu - bv * bv)), lit = -0.45 * bu - 0.55 * bv + 0.7 * nz + (hsh(x, y + v * 31) - 0.5) * 0.5;
      let k = Math.max(0, Math.min(3, Math.floor(lit * 3.2 + 0.6)));
      if (K.pointy && hsh(x * 3, y) > 0.8) k = Math.max(0, k - 1);
      if (bu * bu + bv * bv > 0.8 && hsh(x, y) > 0.5) continue;     // ragged edge
      put(x, y, pal[k]);
    }
  }
  g.putImageData(im, 0, 0);
  return { cv, ox: Math.round(cx), oy: base };
}
export function plantArt(kind, v) { const k = kind + v; let a = cache.get(k); if (!a) cache.set(k, a = makeArt(kind, v)); return a; }

// The plants standing in a box of the world (world px): [{x, y, kind, v}]
export function plantsIn(x0, y0, x1, y1) {
  const out = [], CS = ground.CS;
  for (let r = Math.max(0, Math.floor(y0 / CS)); r <= Math.min(ground.GH - 1, Math.floor(y1 / CS)); r++)
    for (let c = Math.max(0, Math.floor(x0 / CS)); c <= Math.min(ground.GW - 1, Math.floor(x1 / CS)); c++) {
      const p = ground.plantCell(c, r); if (!p) continue;
      const nS = Math.floor(p.s * 3 + hsh(c, r * 7 + 1)), nU = Math.floor(p.u * 2.4 + hsh(c * 5 + 3, r));
      for (let k = 0; k < nS + nU; k++) {
        const x = (c + 0.1 + 0.8 * hsh(c * 13 + k, r * 17)) * CS, y = (r + 0.15 + 0.8 * hsh(c * 19, r * 23 + k)) * CS;
        if (ground.boulderAt(x, y, 6)) continue;
        const h = hsh(c * 29 + k * 7, r * 31);
        const kind = k < nS ? (p.wet > 0.45 || h < 0.6 ? "briar" : "sumac") : (p.wet > 0.55 ? "fern" : h < 0.5 ? "dogwood" : h < 0.8 ? "holly" : "fern");
        out.push({ x, y, kind, v: Math.floor(hsh(c * 37 + k, r * 41) * VARIANTS) });
      }
    }
  return out;
}
