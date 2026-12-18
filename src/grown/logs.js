// ─── Fallen-log art (Dec 17) ──────────────────────────────────────────────────
// A log lies along the line its tree fell (forest.js): a cylinder on the ground, lit from above and the north,
// thinner toward its broken tip, with bark lines running along it (pine's redder, plated; oak's grey-brown).
// As it rots (stage 0 → 1) it goes grey, then mossy with mushrooms, then soft and flat, a low brown mound.
// A tree blown over alive keeps its tipped-up root plate at the base. Its crown lies at the top end: limbs spread
// either side toward the tip (an oak's long and spreading, a pine's short, in whorls), with twigs and, on a tree blown
// over alive, its leaves, green the first year and brown the next. Twigs and leaves go first (a few years), then
// the smaller branches, while the big limbs last until about halfway through the log's life.
// Cached per log and per tenth of its life (and per year while it's fresh).
import { logStage } from "./forest.js";

const cache = new Map();
const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BARK = { pine: ["#4a2f22", "#7a4e36", "#a26c4a", "#c08a62"].map(hex), oak: ["#3f3a33", "#615849", "#857a69", "#a59a87"].map(hex) };
const GREY = ["#4a4642", "#6d6862", "#8f8a82", "#aaa59c"].map(hex), ROT = ["#3a2a1c", "#4f3a27", "#654b33", "#7a5d40"].map(hex);
const MOSS = hex("#5f7d36"), MOSS2 = hex("#7d9a44"), CAP = hex("#d9cbb0"), SOIL = hex("#5a4632"), ROOT = hex("#6a5440");

function makeArt(lg, st) {
  const ca = Math.cos(lg.ang), sa = Math.sin(lg.ang), ex = ca * lg.len, ey = sa * lg.len;
  const flat = st > 0.65 ? 1 + (st - 0.65) * 1.6 : 1;                 // a rotten log spreads and sinks
  const hw0 = lg.w / 2 * flat, pad = Math.ceil(Math.max(lg.w * 2.2, (lg.cr || 0) * 1.05)) + 4;
  const x0 = Math.floor(Math.min(0, ex)) - pad, y0 = Math.floor(Math.min(0, ey)) - pad, x1 = Math.ceil(Math.max(0, ex)) + pad, y1 = Math.ceil(Math.max(0, ey)) + pad;
  const W = x1 - x0, H = y1 - y0, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), im = g.createImageData(W, H), d = im.data;
  const nx = -sa, ny = ca;                                           // across the log
  const lightAcross = -(nx * -0.35 + ny * -0.94);                    // which side faces the light (up the screen, a bit left)
  const bark = BARK[lg.sp], greyT = Math.min(1, Math.max(0, (st - 0.15) / 0.3)), rotT = Math.min(1, Math.max(0, (st - 0.6) / 0.3));
  const roots = lg.roots && st < 0.7, rr = lg.w * 1.5;
  const put = (o, c, a = 255) => { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = a; };
  // ---- the fallen crown ----
  const age = lg.age, limbK = Math.max(0, 1 - st / 0.5) * (lg.limbs ?? 1), twigK = Math.max(0, 1 - age / 5) * (lg.limbs ?? 1) ** 2;
  const leafC = lg.leafy && age < 2 ? (age < 1 ? (lg.sp === "oak" ? hex("#6f8f34") : hex("#2f5030")) : hex("#8a6a3a")) : null;
  const plot = (x, y, c, a = 255) => { const px = Math.round(x - x0), py = Math.round(y - y0); if (px < 0 || py < 0 || px >= W || py >= H) return; put((py * W + px) * 4, c, a); };
  const line = (ax, ay, bx, by, w0, w1, c) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i <= n; i++) { const t = i / Math.max(1, n), x = ax + (bx - ax) * t, y = ay + (by - ay) * t, ww = w0 + (w1 - w0) * t; for (let oy = -Math.floor(ww / 2); oy <= Math.floor((ww - 1) / 2); oy++) for (let ox = -Math.floor(ww / 2); ox <= Math.floor((ww - 1) / 2); ox++) plot(x + ox, y + oy, c); } };
  if (lg.cr && limbK > 0.02) {
    const rnd = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)((lg.seed * 7 + 13) | 0);
    const oak = lg.sp === "oak", nLimb = oak ? 10 : 12, wood = mix(mix(bark[1], GREY[1], greyT), ROT[1], rotT), woodL = mix(mix(bark[2], GREY[2], greyT), ROT[2], rotT);
    const cb = lg.cb ?? 0.5, tips = [];
    for (let k = 0; k < nLimb; k++) {
      const tt = cb + (1 - cb) * (k + rnd() * 0.8) / nLimb, side = k % 2 ? 1 : -1;
      const a = lg.ang + side * (oak ? 0.55 + rnd() * 0.6 : 0.9 + rnd() * 0.5), L0 = lg.cr * (oak ? 0.55 + rnd() * 0.45 : 0.55 + rnd() * 0.4) * (oak ? 1 - (tt - cb) * 0.35 : 1.15 - (tt - cb) / (1 - cb + 0.01) * 0.75);
      const L = L0 * (0.4 + 0.6 * limbK); if (L < 3) continue;
      const bx = ex * tt, by = ey * tt, mx = bx + Math.cos(a) * L * 0.55, my = by + Math.sin(a) * L * 0.55 + (rnd() - 0.5) * 3, tx = bx + Math.cos(a + side * 0.15) * L, ty = by + Math.sin(a + side * 0.15) * L;
      const w0 = Math.max(1, Math.min(lg.w * 0.5, oak ? 4 : 2));
      line(bx, by, mx, my, w0, Math.max(1, w0 - 1), wood); line(mx, my, tx, ty, Math.max(1, w0 - 1), 1, woodL);
      // twigs off each limb, while they last
      if (twigK > 0.05) for (let j = 0; j < (oak ? 6 : 3); j++) { const q = 0.35 + rnd() * 0.6, sx = bx + (tx - bx) * q, sy = by + (ty - by) * q, a2 = a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), l2 = L * (0.25 + rnd() * 0.2) * twigK;
        const ux = sx + Math.cos(a2) * l2, uy = sy + Math.sin(a2) * l2; line(sx, sy, ux, uy, 1, 1, woodL); tips.push([ux, uy]); if (oak) tips.push([(sx + ux) / 2, (sy + uy) / 2]); }
      tips.push([tx, ty]);
    }
    // leaves still on a tree blown over alive: clusters at the tips, green, then brown, then gone
    if (leafC) { const dark = leafC.map(v => v * 0.55), lite = mix(leafC, [255, 250, 200], 0.22), r = oak ? 6 : 4;
      for (const [x, y] of tips) { const cx = x + (rnd() - 0.5) * 2, cy = y + (rnd() - 0.5) * 2;
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { const q = Math.hypot(ox, oy * 1.25) / r; if (q > 1 || (q > 0.7 && hsh(Math.round(cx + ox), Math.round(cy + oy)) > 0.55)) continue;
          plot(cx + ox, cy + oy, q > 0.75 || oy > r * 0.4 ? dark : oy < -r * 0.3 && hsh(ox + 9, oy) > 0.5 ? lite : leafC); } } }
  }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const wx = px + x0 + 0.5, wy = py + y0 + 0.5, o = (py * W + px) * 4;
    const t = (wx * ex + wy * ey) / (lg.len * lg.len), s = (wx * nx + wy * ny);
    // root plate: a disc of soil and roots standing up at the base
    if (roots) { const bx = wx + ca * rr * 0.35, by = wy + sa * rr * 0.35, q = Math.hypot(bx, by * 1.2);
      if (q < rr * (0.85 + 0.15 * hsh(Math.round(Math.atan2(by, bx) * 6), 3))) { const k = 0.7 + 0.3 * (1 - q / rr) + (hsh(px, py) - 0.5) * 0.25; put(o, hsh(px >> 1, py >> 1) > 0.82 ? ROOT : SOIL.map(v => v * k)); continue; } }
    if (t < -0.01 || t > 1.01) continue;
    const jag = t > 0.93 ? (hsh(Math.round(s), 7) * 0.6) : 0;          // a broken, ragged tip
    if (t > 1 - jag * 0.07) continue;
    const hw = hw0 * (1 - 0.4 * t);
    // its shadow on the ground (south of it)
    if (Math.abs(s - 1.5) < hw && Math.abs(s) >= hw) { put(o, [20, 26, 14], 80); continue; }
    if (Math.abs(s) >= hw) {
      // fresh logs: a few snapped branch stubs off the sides near the top
      if (st < 0.2 && t > 0.35 && Math.abs(s) < hw + 5 && hsh(Math.round(t * lg.len / 2), s > 0 ? 1 : 2) > 0.86) put(o, bark[1]);
      continue;
    }
    const u = s / hw, nz = Math.sqrt(Math.max(0, 1 - u * u));
    let b = 0.45 + 0.4 * nz * (st > 0.65 ? 0.6 : 1) + 0.3 * u * Math.sign(lightAcross || 1) * -1;
    if (Math.abs(u) > 0.86) b -= 0.25;                                // outline
    const along = Math.round(t * lg.len / (lg.sp === "pine" ? 4 : 3));
    if (hsh(along, Math.round(u * 3 + 3)) > 0.78) b -= 0.18;          // bark lines along it
    b += (hsh(px, py) - 0.5) * 0.12;
    const k = Math.max(0, Math.min(3, Math.floor(b * 3.8)));
    let c = mix(mix(bark[k], GREY[k], greyT), ROT[k], rotT);
    // moss and mushrooms while it rots
    if (st > 0.35 && nz > 0.3 && hsh(px >> 1, py >> 1) < (st - 0.35) * 1.3 * (u < 0 ? 1.2 : 0.7)) c = hsh(px, py) > 0.5 ? MOSS : MOSS2;
    if (st > 0.4 && st < 0.8 && hsh(px >> 1, (py >> 1) + 11) > 0.985) c = CAP;
    put(o, c);
  }
  g.putImageData(im, 0, 0);
  return { cv, ox: x0, oy: y0 };
}
// draw a log (its base at lg.x, lg.y)
export function drawLog(ctx, lg, camX, camY) {
  const st = logStage(lg), k = lg.id + ":" + Math.floor(st * 10) + ":" + Math.min(lg.age, 6);
  let a = cache.get(lg.id);
  if (!a || a.k !== k) { a = { ...makeArt(lg, st), k }; cache.set(lg.id, a); }
  ctx.drawImage(a.cv, Math.round(lg.x + a.ox - camX), Math.round(lg.y + a.oy - camY));
}
export function resetLogArt() { cache.clear(); }
