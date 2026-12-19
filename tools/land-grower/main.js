// ─── Land grower tool (Dec 17) ────────────────────────────────────────────────
// Built from the game's own grown-land code (src/grown), so the tool and the game always match:
// same map (120 x 90 tiles of 32 px), same ground, same forest rules, same tree art and ground painter.
// Build: node tools/land-grower/build.mjs  →  docs/concepts/land-grower/index.html
import { ground } from "../../src/grown/ground.js";
import { newForest, year, plant, plantFew } from "../../src/grown/forest.js";
import { treeArt, ART_W, ART_GY } from "../../src/grown/treeArt.js";
import { paintChunk, chunkAt, resetChunks, CH } from "../../src/grown/paint.js";
import { drawBoulder, boulderShadow, resetBoulderArt } from "../../src/grown/boulders.js";
import { plantsIn, plantArt } from "../../src/grown/understory.js";
import { snagArt, logArt, resetDeadArt } from "../../src/grown/deadArt.js";
import { logStage } from "../../src/grown/forest.js";

const $ = id => document.getElementById(id);
const GW = ground.GW, GH = ground.GH, CS = ground.CS, WW = GW * CS, WH = GH * CS;
const OV = 8 / CS;                       // overview: 8 px a tile
const map = $("map"), mctx = map.getContext("2d");
const near = $("near"), nctx = near.getContext("2d");
map.width = GW * 8; map.height = GH * 8;
let forest = null, view = "both", trees = "above", play = 0, tap = "look";
let look = { x: WW / 2, y: WH / 2 };      // centre of the close-up, in world px
const arts = new Map();

function newLand(seed) {
  $("stat").textContent = "Growing the land…";
  setTimeout(() => {
    ground.newLand({ seed, rain: +$("rain").value });
    forest = newForest(seed); arts.clear(); resetChunks(); resetBoulderArt(); resetDeadArt();
    ground.setCanopy([]); draw();
  }, 20);
}

// ---- overview: every tile's colour, trees as crowns seen from above ----
const ovImg = document.createElement("canvas"); ovImg.width = GW; ovImg.height = GH;
let ovKey = "";
function drawMap() {
  const key = ground.ver + view;
  if (key !== ovKey) {
    const L = ground.cellLook(view), g = ovImg.getContext("2d"), im = g.createImageData(GW, GH);
    for (let i = 0; i < GW * GH; i++) { im.data[i * 4] = L.R3[i * 3]; im.data[i * 4 + 1] = L.R3[i * 3 + 1]; im.data[i * 4 + 2] = L.R3[i * 3 + 2]; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); ovKey = key;
  }
  mctx.imageSmoothingEnabled = false; mctx.drawImage(ovImg, 0, 0, map.width, map.height);
  // logs: brown lines, greying as they rot
  for (const lg of forest.logs) { const s = logStage(lg); mctx.strokeStyle = s < 0.4 ? "#7a5a3c" : s < 0.7 ? "#6f7a4a" : "#5a4632"; mctx.lineWidth = Math.max(1.5, lg.w * OV * 1.5); mctx.beginPath(); mctx.moveTo(lg.x * OV, lg.y * OV); mctx.lineTo((lg.x + Math.cos(lg.ang) * lg.len) * OV, (lg.y + Math.sin(lg.ang) * lg.len) * OV); mctx.stroke(); }
  // boulders: small grey dots
  for (const b of ground.boulders) { mctx.fillStyle = b.kind === "granite" ? "#cfc7ba" : "#8a7f70"; mctx.fillRect(Math.round(b.x * OV - 1), Math.round(b.y * OV - 1), Math.max(2, Math.round(b.r * OV * 1.6)), Math.max(2, Math.round(b.r * OV * 1.2))); }
  if (trees === "above") {
    for (const t of [...forest.trees].sort((a, b) => a.H - b.H)) {
      const x = t.x * OV, y = t.y * OV, r = Math.max(1.2, t.R * OV);
      if (t.dead) { mctx.strokeStyle = "rgba(220,214,200,.7)"; mctx.lineWidth = 1; mctx.beginPath(); mctx.arc(x, y, Math.max(1.5, r * 0.35), 0, 7); mctx.stroke(); continue; }
      const [c1, c2, c3] = t.sp === "oak" ? ["#3f5a22", "#6f8f34", "#a3b552"] : ["#1f3420", "#2f5030", "#4f7445"];
      mctx.fillStyle = "rgba(0,0,0,.25)"; mctx.beginPath(); mctx.arc(x - r * 0.12, y + r * 0.18, r, 0, 7); mctx.fill();
      mctx.fillStyle = c1; mctx.beginPath(); mctx.arc(x, y, r, 0, 7); mctx.fill();
      mctx.fillStyle = c2; mctx.beginPath(); mctx.arc(x - r * 0.08, y - r * 0.1, r * 0.8, 0, 7); mctx.fill();
      mctx.fillStyle = c3; mctx.beginPath(); mctx.arc(x - r * 0.25, y - r * 0.3, r * 0.35, 0, 7); mctx.fill();
    }
  }
  // where the close-up is
  const W = near.width, H = near.height, cx = Math.max(0, Math.min(WW - W, look.x - W / 2)), cy = Math.max(0, Math.min(WH - H, look.y - H / 2));
  mctx.strokeStyle = "#f2a73b"; mctx.lineWidth = 2; mctx.strokeRect(cx * OV + 1, cy * OV + 1, W * OV - 2, H * OV - 2);
}

// ---- close-up: a piece of the land at the game's own size, as you'd walk it ----
function drawNear() {
  const W = near.width, H = near.height;
  const cam = { x: Math.max(0, Math.min(WW - W, look.x - W / 2)), y: Math.max(0, Math.min(WH - H, look.y - H / 2)) };
  nctx.imageSmoothingEnabled = false; nctx.fillStyle = "#1a2614"; nctx.fillRect(0, 0, W, H);
  for (let cy = Math.floor(cam.y / CH); cy <= Math.floor((cam.y + H) / CH); cy++)
    for (let cx = Math.floor(cam.x / CH); cx <= Math.floor((cam.x + W) / CH); cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= WW || cy * CH >= WH) continue;
      let e = chunkAt(cx, cy); if (!e || e.ver !== ground.ver || e.view !== view) e = paintChunk(cx, cy, view);
      nctx.drawImage(e.cv, Math.round(cx * CH - cam.x), Math.round(cy * CH - cam.y));
    }
  const bos = ground.boulders.filter(b => b.x > cam.x - 80 && b.x < cam.x + W + 80 && b.y > cam.y - 20 && b.y < cam.y + H + 80);
  const dbud = { n: 16 };   // (at most this many dead trees redrawn a step; the rest show last year's)
  for (const lg of forest.logs) { const r = lg.len + 60; if (lg.x > cam.x - r && lg.x < cam.x + W + r && lg.y > cam.y - r && lg.y < cam.y + H + r) { const a = logArt(lg, dbud); nctx.drawImage(a.cv, Math.round(lg.x - a.ox - cam.x), Math.round(lg.y - a.oy - cam.y)); } }
  nctx.fillStyle = "rgba(0,0,0,0.28)"; for (const b of bos) boulderShadow(nctx, b, cam.x, cam.y);
  if (trees === "none") { for (const b of bos.sort((a, c) => a.y - c.y)) drawBoulder(nctx, b, cam.x, cam.y); return; }
  const vis = forest.trees.filter(t => t.x > cam.x - ART_W / 2 && t.x < cam.x + W + ART_W / 2 && t.y > cam.y - 10 && t.y < cam.y + H + 260).sort((a, b) => a.y - b.y);
  const list = vis.map(t => { if (t.dead) return [t, null, snagArt(t, dbud)]; const a = treeArt(t, arts.get(t.id)); arts.set(t.id, a); return [t, a]; });
  nctx.globalAlpha = 0.32;
  for (const [t, a] of list) if (a && a.cv._sh) nctx.drawImage(a.cv._sh, Math.round(t.x - ART_W / 2 - ART_W - cam.x), Math.round(t.y - ART_GY - cam.y));
  nctx.globalAlpha = 1;
  const items = [...list.map(([t, a, sn]) => ({ y: t.y, t, a, sn })), ...bos.map(b => ({ y: b.y, b })), ...plantsIn(cam.x - 20, cam.y - 10, cam.x + W + 20, cam.y + H + 40).map(pl => ({ y: pl.y, pl }))].sort((p, q) => p.y - q.y);
  for (const it of items) { if (it.sn) { nctx.drawImage(it.sn.cv, Math.round(it.t.x - it.sn.ox - cam.x), Math.round(it.t.y - it.sn.oy - cam.y)); continue; } if (it.pl) { const a = plantArt(it.pl.kind, it.pl.v); nctx.drawImage(a.cv, Math.round(it.pl.x - a.ox - cam.x), Math.round(it.pl.y - a.oy - cam.y)); continue; } if (it.b) drawBoulder(nctx, it.b, cam.x, cam.y); else nctx.drawImage(it.a.cv, Math.round(it.t.x - ART_W / 2 - cam.x), Math.round(it.t.y - ART_GY - cam.y)); }
  if (arts.size > 200) { const keep = new Set(vis.map(t => t.id)); for (const id of arts.keys()) if (!keep.has(id)) arts.delete(id); }
}

function draw() {
  if (!forest) return;
  drawMap(); drawNear();
  const al = forest.trees.filter(t => !t.dead), no = al.filter(t => t.sp === "oak").length, np = al.length - no, sn = forest.trees.length - al.length;
  $("stat").textContent = `Year ${forest.year}${ground.yearKind ? ` (${ground.yearKind})` : ""} · ${no} oak${no === 1 ? "" : "s"}, ${np} pine${np === 1 ? "" : "s"}${sn ? ` · ${sn} dead standing` : ""}` + (forest.trees.length ? "" : " · plant a few seeds, or tap the map to plant");
  $("log").textContent = forest.log.slice(0, 4).join(" · ");
}

// ---- controls ----
function grow(n) { for (let i = 0; i < n; i++) year(forest); draw(); }
let last = 0;
function loop(ts) {
  if (play && forest && ts - last > 250) { last = ts; grow(play); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

const seg = (id, cb) => $(id).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; for (const x of $(id).children) x.setAttribute("aria-pressed", x === b); cb(b.dataset.v); });
seg("speed", v => { play = +v; });
seg("views", v => { view = v; draw(); });
seg("trees", v => { trees = v; draw(); });
seg("tap", v => { tap = v; });
$("step").onclick = () => grow(1);
$("ten").onclick = () => grow(10);
$("few").onclick = () => { plantFew(forest); draw(); };
$("newland").onclick = () => newLand(+$("seed").value || 1);
$("seed").onchange = () => newLand(+$("seed").value || 1);
$("rain").oninput = () => { $("rainv").textContent = $("rain").value; };
$("rain").onchange = () => newLand(+$("seed").value || 1);
map.addEventListener("click", e => {
  const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * WW, y = (e.clientY - r.top) / r.height * WH;
  if (tap === "look") { look = { x, y }; draw(); return; }
  if (!ground.okSpot(x, y)) return;
  plant(forest, tap, x, y); draw();
});
window.__land = { get forest() { return forest; }, ground, grow, draw, years: n => { for (let i = 0; i < n; i++) year(forest); }, setLook: (x, y) => { look = { x, y }; draw(); } };
newLand(7);
