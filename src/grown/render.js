// ─── Drawing the grown land (Dec 17) ──────────────────────────────────────────
// The ground is painted in 256 px pieces from each tile's colour (soft shading, blended across tiles,
// with ledges where the ground is steep); the trees are drawn with their grown art, sorted with you
// by how far down the screen they stand, and a round window is cut through any tree in front of you.
import { TS } from "../config.js";
import { ground } from "./ground.js";
import { treeArt, ART_W, ART_GY } from "./treeArt.js";
import { paintChunk, chunkAt, resetChunks, CH } from "./paint.js";
import { drawBoulder, boulderShadow, resetBoulderArt } from "./boulders.js";
import { plantsIn, plantArt } from "./understory.js";
import { snagArt, logArt, forgetDead, resetDeadArt } from "./deadArt.js";
import { drawPlayer, drawDoorAt, drawFloats } from "../world/render.js";

const HOLE_R = 100;
const arts = new Map();
let holeCv = null;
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
      let e = chunkAt(cx, cy);
      if ((!e || e.ver !== ground.ver) && (paints-- > 0 || !e)) e = paintChunk(cx, cy);
      ctx.drawImage(e.cv, Math.round(cx * CH - cam.x), Math.round(cy * CH - cam.y));
    }
  // trees in view (their art reaches up and to the sides of where they stand)
  const px = player.col * TS, py = player.row * TS;
  const vis = forest.trees.filter(t => t.x > cam.x - ART_W && t.x < cam.x + W + ART_W && t.y > cam.y - 10 && t.y < cam.y + H + 260);
  const budget = { n: arts.size === 0 ? 999 : 5 };
  vis.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py));
  const items = [];
  const dbud = { n: arts.size === 0 ? 999 : 1 }, keepDead = new Set();   // (one dead tree redrawn a frame: they change once a year)
  for (const t of vis) { if (t.dead) { keepDead.add("t" + t.id); items.push({ y: t.y, t, s: snagArt(t, dbud) }); continue; } const a = artFor(t, budget); items.push({ y: t.y, t, a }); }
  // shadows first, on the ground
  ctx.globalAlpha = 0.32;
  for (const it of items) if (it.a && it.a.cv._sh) ctx.drawImage(it.a.cv._sh, Math.round(it.t.x - ART_W / 2 - ART_W - cam.x), Math.round(it.t.y - ART_GY - cam.y));
  ctx.globalAlpha = 1;
  // fallen logs lie flat on the ground, under everything standing
  for (const lg of forest.logs || []) { const r = lg.len + 60; if (lg.x > cam.x - r && lg.x < cam.x + W + r && lg.y > cam.y - r && lg.y < cam.y + H + r) { keepDead.add("l" + lg.id); const a = logArt(lg, dbud); ctx.drawImage(a.cv, Math.round(lg.x - a.ox - cam.x), Math.round(lg.y - a.oy - cam.y)); } }
  forgetDead(keepDead);
  // boulders: a soft shadow on the ground, then drawn in with the trees and you, by how far down they sit
  const bos = ground.boulders.filter(b => b.x > cam.x - 80 && b.x < cam.x + W + 80 && b.y > cam.y - 20 && b.y < cam.y + H + 80);
  ctx.fillStyle = "rgba(0,0,0,0.28)"; for (const b of bos) boulderShadow(ctx, b, cam.x, cam.y);
  for (const b of bos) items.push({ y: b.y, bo: b });
  for (const pl of plantsIn(cam.x - 20, cam.y - 10, cam.x + W + 20, cam.y + H + 40)) items.push({ y: pl.y, pl });
  const door = forest.door;
  if (door) items.push({ y: (door.r + 0.95) * TS, door: true });
  items.push({ y: py + 6, player: true });
  items.sort((a, b) => a.y - b.y);
  const hx = px - cam.x, hy = py - cam.y - 12;
  for (const it of items) {
    if (it.player) { drawPlayer(ctx, player, cam, false); continue; }
    if (it.door) { drawDoorAt(ctx, door.c, door.r, cam, tick); continue; }
    if (it.pl) { const a = plantArt(it.pl.kind, it.pl.v); ctx.drawImage(a.cv, Math.round(it.pl.x - a.ox - cam.x), Math.round(it.pl.y - a.oy - cam.y)); continue; }
    if (it.bo) { drawBoulder(ctx, it.bo, cam.x, cam.y); continue; }
    const cv = it.s ? it.s.cv : it.a.cv, left = Math.round(it.s ? it.t.x - it.s.ox - cam.x : it.t.x - ART_W / 2 - cam.x), top = Math.round(it.s ? it.t.y - it.s.oy - cam.y : it.t.y - ART_GY - cam.y);
    // you behind it: a round window through it around you, fading out toward its edge
    const nx = Math.max(left, Math.min(hx, left + cv.width)), ny = Math.max(top, Math.min(hy, top + cv.height));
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
export function resetGrownArt() { arts.clear(); resetChunks(); resetBoulderArt(); resetDeadArt(); }
