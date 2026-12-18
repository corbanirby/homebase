// ─── Painting the grown land's ground (Dec 17) ────────────────────────────────
// In 256 px pieces, from each tile's colour (ground.cellLook): colours blend across tiles, water and land meet
// with a little wobble, and ledges (cliff faces, dark sides, lit rims) are drawn where the ground is steep.
// Shared by the game (render.js) and the Land grower tool, so both look the same.
import { ground } from "./ground.js";
export const CH = 256;
const chunks = new Map();
export const chunkAt = (cx, cy) => chunks.get(cx + "," + cy);
export const resetChunks = () => chunks.clear();
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

export function paintChunk(cx, cy, view = "both") {
  const L = ground.cellLook(view), { GW, GH, CS } = ground, R3 = L.R3, C = L.C;
  let e = chunks.get(cx + "," + cy);
  if (!e) { const cv = document.createElement("canvas"); cv.width = CH; cv.height = CH; e = { cv, ver: -1 }; chunks.set(cx + "," + cy, e); }
  const g = e.cv.getContext("2d"), im = g.createImageData(CH, CH), d = im.data;
  const ci = (x, y) => Math.max(0, Math.min(GH - 1, y)) * GW + Math.max(0, Math.min(GW - 1, x));
  for (let py = 0; py < CH; py++) for (let px = 0; px < CH; px++) {
    const wx = cx * CH + px, wy = cy * CH + py, o = (py * CH + px) * 4;
    const fx = wx / CS - 0.5, fy = wy / CS - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const ids = [ci(x0, y0), ci(x0 + 1, y0), ci(x0, y0 + 1), ci(x0 + 1, y0 + 1)], w = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty];
    // water or land here: water wins where most of the nearby tiles are water (a little wobble keeps shores from looking ruled)
    let wsum = 0; for (let k = 0; k < 4; k++) if (L.wat[ids[k]]) wsum += w[k];
    const isW = wsum > 0.45 + (hsh(wx >> 3, wy >> 3) - 0.5) * 0.25;
    let r = 0, gg = 0, b = 0, tw = 0;
    for (let k = 0; k < 4; k++) { if (!!L.wat[ids[k]] !== isW) continue; const i = ids[k]; r += R3[i * 3] * w[k]; gg += R3[i * 3 + 1] * w[k]; b += R3[i * 3 + 2] * w[k]; tw += w[k]; }
    if (tw > 0) { r /= tw; gg /= tw; b /= tw; } else { const i = ci(Math.floor(wx / CS), Math.floor(wy / CS)); r = R3[i * 3]; gg = R3[i * 3 + 1]; b = R3[i * 3 + 2]; }
    let kk = 1 + ((BAY[(wy & 3) * 4 + (wx & 3)] / 16) - 0.5) * 0.06 + (hsh(wx >> 1, wy >> 1) - 0.5) * 0.06;
    // grass tufts: little dark blades with a lit tip, thicker where the grass is
    { const gcv = L.gc[ci(Math.floor(wx / CS), Math.floor(wy / CS))]; if (gcv > 0.3) { const th = 1 - gcv * 0.13; if (hsh(wx, wy * 3) > th) kk *= 0.84; else if (hsh(wx, (wy + 1) * 3) > th) kk *= 1.12; } }
    // ledges where the ground is steep: a cliff face below higher ground to the north, dark sides, a lit rim on top
    const cxl = Math.floor(wx / CS), cyl = Math.floor(wy / CS), i = ci(cxl, cyl), lx = wx - cxl * CS, ly = wy - cyl * CS;
    // bare granite: speckled grey with dark lichen spots, and smooth (no little ledge lines) apart from real cliffs
    if (L.gran[i]) { kk += (hsh(wx >> 1, wy >> 1) - 0.5) * 0.05 + (hsh(wx >> 3, wy >> 3) - 0.5) * 0.06 + (hsh(wx >> 2, wy >> 2) > 0.985 ? -0.18 : 0); }
    if (L.steep[i] && !L.wat[i] && !L.gran[i]) {
      const lv = L.lv[i], n = cyl > 0 ? L.lv[ci(cxl, cyl - 1)] : lv, wv = cxl > 0 ? L.lv[ci(cxl - 1, cyl)] : lv, ev = cxl < GW - 1 ? L.lv[ci(cxl + 1, cyl)] : lv, sv = cyl < GH - 1 ? L.lv[ci(cxl, cyl + 1)] : lv;
      const nGran = cyl > 0 && L.gran[ci(cxl, cyl - 1)];   // (below a granite dome: a smooth rock slope, not a cliff)
      if (n > lv && ly < 24 && !nGran) { const t = ly / 24; r = C.face[0] + (C.faceD[0] - C.face[0]) * t * 0.7; gg = C.face[1] + (C.faceD[1] - C.face[1]) * t * 0.7; b = C.face[2] + (C.faceD[2] - C.face[2]) * t * 0.7; kk = 0.95 + (ly % 6 === 0 ? -0.06 : 0) + (hsh(wx, wy >> 2) - 0.5) * 0.08; }
      else if (n > lv && ly < 26 && !nGran) kk *= 0.7;                       // the foot of the cliff
      else if (wv > lv && lx < 2) kk *= 0.72; else if (ev > lv && lx >= CS - 2) kk *= 0.72;
      else if (sv > lv && ly >= CS - 2) kk *= 0.78;
      else if (n < lv && ly < 2) kk *= 1.16;
    }
    d[o] = Math.max(0, Math.min(255, r * kk)); d[o + 1] = Math.max(0, Math.min(255, gg * kk)); d[o + 2] = Math.max(0, Math.min(255, b * kk)); d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); e.ver = ground.ver; e.view = view; return e;
}

