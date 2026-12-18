// ─── Boulder art (Dec 17) ─────────────────────────────────────────────────────
// Each boulder is drawn from its own seed as pixel art: a lumpy rounded body lit from above and the south (like the
// ground), stepped into a few tones with a little dither, a dark outline, lichen spots, and for gneiss its bands.
// Granite is light grey with a pink cast and rounder; gneiss is darker, browner and a little more angular.
const cache = new Map();
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const PAL = {
  granite: ["#5d5852", "#7e776e", "#a39b90", "#c4bcb0", "#ddd6ca"],
  gneiss: ["#3f3a33", "#5a5248", "#776d60", "#968a7a", "#b3a693"],
};
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// returns { cv, ox, oy }: draw cv at (b.x - ox, b.y - oy)
export function boulderArt(b) {
  const got = cache.get(b.id); if (got && got.r === b.r) return got;
  const r = rng(b.seed), w = Math.ceil(b.r * 2) + 4, hgt = Math.ceil(b.r * 1.5) + 4;
  const cv = document.createElement("canvas"); cv.width = w + 8; cv.height = hgt;
  const g = cv.getContext("2d"), im = g.createImageData(cv.width, cv.height), d = im.data;
  const pal = PAL[b.kind].map(hex), angular = b.kind === "gneiss";
  // outline: a few lumps around the rim (more, and sharper, for gneiss)
  const lumps = []; for (let k = 0; k < (angular ? 7 : 5); k++) lumps.push([r() * 6.28, (angular ? 0.16 : 0.1) * (0.5 + r()), angular ? 3 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2)]);
  const rim = a => { let v = 1; for (const [p, amp, f] of lumps) v += amp * Math.cos(a * f + p); return v; };
  const cx = b.r + 2, cy = hgt - b.r * 0.62 - 2, rx = b.r, ry = b.r * 0.82, tall = 0.9 + r() * 0.35;
  const inside = (x, y) => { const u = (x - cx) / rx, v = (y - cy) / (ry * tall); const a = Math.atan2(v, u); return Math.hypot(u, v) < rim(a) && y < hgt - 2 - (Math.abs(u) > 0.85 ? 1 : 0); };
  const L = [-0.35, -0.55, 0.76];            // light from above, a little from the left and the south
  const band = r() * 6.28, lich = [];
  for (let k = 0; k < Math.round(b.r / 6); k++) lich.push([cx + (r() - 0.5) * rx * 1.2, cy - r() * ry * 0.9, 0.8 + r() * 1.3]);
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const o = (y * cv.width + x) * 4;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    const u = (x - cx) / rx, v = (y - cy) / (ry * tall), dd = Math.min(0.98, u * u + v * v), nz = Math.sqrt(1 - dd);
    let lit = Math.max(0, u * L[0] + v * L[1] + nz * L[2]);
    if (y > cy + ry * 0.25) lit *= 0.75;      // its underside, in its own shade
    lit += ((BAY[(y & 3) * 4 + (x & 3)] / 16) - 0.5) * 0.18;
    if (angular) lit += Math.sin((x * 0.25 + y * 0.9) + band) * 0.08;   // gneiss bands
    let k = Math.max(0, Math.min(4, Math.floor(lit * 4.6)));
    if (edge) k = 0;
    let c = pal[k];
    for (const [lx, ly, lr] of lich) if (!edge && Math.hypot(x - lx, y - ly) < lr) c = (x + y) & 1 ? [116, 128, 88] : [96, 108, 74];
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const out = { cv, ox: cx, oy: hgt - 2, r: b.r };
  cache.set(b.id, out); return out;
}
export function boulderShadow(ctx, b, camX, camY) {
  const k = 1 - (b.sink || 0) * 0.7; ctx.beginPath(); ctx.ellipse(b.x - camX + b.r * 0.2 * k, b.y - camY - 1, b.r * 1.05 * k, b.r * 0.38 * k, 0, 0, 7); ctx.fill();
}
// draw a boulder, sunk into the ground as far as soil has piled up round it (sink 0 to 1)
export function drawBoulder(ctx, b, camX, camY) {
  const a = boulderArt(b), k = 1 - (b.sink || 0) * 0.85, hv = Math.max(2, Math.round(a.oy * k));
  ctx.drawImage(a.cv, 0, 0, a.cv.width, hv, Math.round(b.x - a.ox - camX), Math.round(b.y - hv - camY), a.cv.width, hv);
}
export function resetBoulderArt() { cache.clear(); }
