// ─── Drawing the grown land (Dec 17) ──────────────────────────────────────────
// The ground is painted in 256 px pieces from each tile's colour (soft shading, blended across tiles,
// with ledges where the ground is steep); the trees are drawn with their grown art, sorted with you
// by how far down the screen they stand, and a round window is cut through any tree in front of you.
import { TS } from "../config.js";
import { ground } from "./ground.js";
import { treeArt, ART_W, ART_GY } from "./treeArt.js";
import { drawPlayer, drawDoorAt, drawFloats } from "../world/render.js";

const CH = 256, HOLE_R = 100;
const chunks = new Map();
const arts = new Map();
let holeCv = null;
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

function paintChunk(cx, cy) {
  const L = ground.cellLook(), { GW, GH, CS } = ground, R3 = L.R3, C = L.C;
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
    // ledges where the ground is steep: a cliff face below higher ground to the north, dark sides, a lit rim on top
    const cxl = Math.floor(wx / CS), cyl = Math.floor(wy / CS), i = ci(cxl, cyl), lx = wx - cxl * CS, ly = wy - cyl * CS;
    // bare granite: speckled grey with dark lichen spots, and smooth (no little ledge lines) apart from real cliffs
    if (L.gran[i]) { kk += (hsh(wx >> 1, wy >> 1) - 0.5) * 0.05 + (hsh(wx >> 3, wy >> 3) - 0.5) * 0.06 + (hsh(wx >> 2, wy >> 2) > 0.985 ? -0.18 : 0); }
    if (L.steep[i] && !L.wat[i] && !L.gran[i]) {
      const lv = L.lv[i], n = cyl > 0 ? L.lv[ci(cxl, cyl - 1)] : lv, wv = cxl > 0 ? L.lv[ci(cxl - 1, cyl)] : lv, ev = cxl < GW - 1 ? L.lv[ci(cxl + 1, cyl)] : lv, sv = cyl < GH - 1 ? L.lv[ci(cxl, cyl + 1)] : lv;
      if (n > lv && ly < 24) { const t = ly / 24; r = C.face[0] + (C.faceD[0] - C.face[0]) * t * 0.7; gg = C.face[1] + (C.faceD[1] - C.face[1]) * t * 0.7; b = C.face[2] + (C.faceD[2] - C.face[2]) * t * 0.7; kk = 0.95 + (ly % 6 === 0 ? -0.06 : 0) + (hsh(wx, wy >> 2) - 0.5) * 0.08; }
      else if (n > lv && ly < 26) kk *= 0.7;                       // the foot of the cliff
      else if (wv > lv && lx < 2) kk *= 0.72; else if (ev > lv && lx >= CS - 2) kk *= 0.72;
      else if (sv > lv && ly >= CS - 2) kk *= 0.78;
      else if (n < lv && ly < 2) kk *= 1.16;
    }
    d[o] = Math.max(0, Math.min(255, r * kk)); d[o + 1] = Math.max(0, Math.min(255, gg * kk)); d[o + 2] = Math.max(0, Math.min(255, b * kk)); d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); e.ver = ground.ver; return e;
}

// art for a tree, grown when first needed or when it has changed enough (a few a frame, so it never stalls)
function artFor(t, budget) {
  const old = arts.get(t.id);
  if (old && budget.n <= 0) return old;
  const k0 = old?.k;
  const a = treeArt(t, old);
  if (a.k !== k0) budget.n--;
  arts.set(t.id, a); return a;
}

export function drawGrown(ctx, W, H, forest, player, tick, floats = []) {
  const { GW, GH, CS } = ground, WW = GW * CS, HH = GH * CS;
  const cam = { x: Math.max(0, Math.min(WW - W, player.col * TS - W / 2)), y: Math.max(0, Math.min(HH - H, player.row * TS - H / 2)) };
  if (WW < W) cam.x = (WW - W) / 2; if (HH < H) cam.y = (HH - H) / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#1a2614"; ctx.fillRect(0, 0, W, H);
  // ground: stale pieces are shown until they're repainted (a few a frame)
  let paints = arts.size === 0 ? 99 : 6;
  for (let cy = Math.max(0, Math.floor(cam.y / CH)); cy <= Math.min(Math.ceil(HH / CH) - 1, Math.floor((cam.y + H) / CH)); cy++)
    for (let cx = Math.max(0, Math.floor(cam.x / CH)); cx <= Math.min(Math.ceil(WW / CH) - 1, Math.floor((cam.x + W) / CH)); cx++) {
      let e = chunks.get(cx + "," + cy);
      if ((!e || e.ver !== ground.ver) && (paints-- > 0 || !e)) e = paintChunk(cx, cy);
      ctx.drawImage(e.cv, Math.round(cx * CH - cam.x), Math.round(cy * CH - cam.y));
    }
  // trees in view (their art reaches up and to the sides of where they stand)
  const px = player.col * TS, py = player.row * TS;
  const vis = forest.trees.filter(t => t.x > cam.x - ART_W && t.x < cam.x + W + ART_W && t.y > cam.y - 10 && t.y < cam.y + H + 260);
  const budget = { n: arts.size === 0 ? 999 : 5 };
  vis.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
  const items = [];
  for (const t of vis) { const a = artFor(t, budget); items.push({ y: t.y, t, a }); }
  // shadows first, on the ground
  ctx.globalAlpha = 0.32;
  for (const it of items) if (it.a.cv._sh) ctx.drawImage(it.a.cv._sh, Math.round(it.t.x - ART_W / 2 - ART_W - cam.x), Math.round(it.t.y - ART_GY - cam.y));
  ctx.globalAlpha = 1;
  const door = forest.door;
  if (door) items.push({ y: (door.r + 0.95) * TS, door: true });
  items.push({ y: py + 6, player: true });
  items.sort((a, b) => a.y - b.y);
  const hx = px - cam.x, hy = py - cam.y - 12;
  for (const it of items) {
    if (it.player) { drawPlayer(ctx, player, cam, false); continue; }
    if (it.door) { drawDoorAt(ctx, door.c, door.r, cam, tick); continue; }
    const left = Math.round(it.t.x - ART_W / 2 - cam.x), top = Math.round(it.t.y - ART_GY - cam.y), cv = it.a.cv;
    // you behind it: a round window through it around you, fading out toward its edge
    const nx = Math.max(left, Math.min(hx, left + ART_W)), ny = Math.max(top, Math.min(hy, top + cv.height));
    if (it.y > py + 2 && Math.hypot(hx - nx, hy - ny) < HOLE_R) {
      if (!holeCv) holeCv = document.createElement("canvas");
      holeCv.width = cv.width; holeCv.height = cv.height;
      const g = holeCv.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(cv, 0, 0);
      g.globalCompositeOperation = "destination-out";
      const grd = g.createRadialGradient(hx - left, hy - top, 0, hx - left, hy - top, HOLE_R);
      grd.addColorStop(0, "rgba(0,0,0,0.9)"); grd.addColorStop(0.5, "rgba(0,0,0,0.9)"); grd.addColorStop(0.78, "rgba(0,0,0,0.5)"); grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = "source-over";
      ctx.drawImage(holeCv, left, top);
    } else ctx.drawImage(cv, left, top);
  }
  if (floats.length) drawFloats(ctx, floats, tick, cam);
  // forget art for trees far away or gone
  if (arts.size > 120) { const keep = new Set(vis.map(t => t.id)); for (const id of arts.keys()) if (!keep.has(id)) arts.delete(id); }
}
export function resetGrownArt() { arts.clear(); chunks.clear(); }
