// ─── Tree decay (Dec 17) ──────────────────────────────────────────────────────
// The mirror image of the tree grower: it takes a tree's own grown skeleton (treeSkeleton) and ages it after death.
//  · Standing dead (a snag): leaves brown and drop; wood greys; the thinnest wood goes first (twigs in a year or
//    two, small branches in a few, big limbs over decades), each piece landing at the foot of the tree; the top
//    often snaps off. Thin wood goes by its own clock: a branch's life grows with its thickness.
//  · The fall: the skeleton tips over the way it falls. The grower draws a tree flat, with no depth, so each limb
//    gets a depth of its own; lying down, the part of the crown that was on the side it fell toward is crushed
//    against the ground and breaks, and the rest sticks up into the air or spreads along the ground.
//  · Lying: branches keep breaking and rotting by thickness (faster where they touch the ground), the trunk greys,
//    grows moss, softens and sinks into a low mound. A tree blown over alive keeps its leaves (green, then brown)
//    and stands its root plate up at the base.
// drawDecay(t, o) → { cv, ox, oy }: draw cv at (t.x - ox, t.y - oy). t: {sp, seed, H, R, base, lean, age};
// o: { dead (years since it died), fell (years dead when it fell, or null while standing), ang (fall direction,
// radians: 0 east, π/2 south, down the screen), roots (blown over alive, root plate up), leafy (it had its leaves
// when it went down) , life (years a log lasts on the ground) }
import { treeSkeleton } from "./treeArt.js";

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BARK = { pine: ["#3a2418", "#5e3c29", "#84553a", "#a8714e", "#c08a62"].map(hex), oak: ["#2e2a25", "#4a443b", "#6a6153", "#8b8070", "#a99d89"].map(hex) };
const GREY = ["#2f2d2a", "#4a4743", "#67625b", "#837d73", "#9d968a"].map(hex);
const ROT = ["#2f2216", "#45321f", "#5d4429", "#735637", "#8a6a46"].map(hex);
const MOSS = ["#3e5222", "#56702c", "#6f8c36", "#8ba845"].map(hex);
const LEAF = { oak: ["#33501f", "#4f7a2c", "#6f9a3a"].map(hex), pine: ["#1f3a22", "#2f5432", "#466f42"].map(hex) };
const BROWN = ["#5a3d20", "#7a5530", "#9a7040"].map(hex);
const SOIL = ["#3e2f20", "#5a4632", "#735b42"].map(hex);

// how many years each piece of wood lasts, by its thickness (oak wood rots more slowly than pine)
function lives(sk, seed) {
  const r = rng(seed * 977 + 3), oak = sk.sp === "oak", K = oak ? 6 : 4;
  return sk.nodes.map(n => (1.5 + K * Math.pow(n.r, 1.5)) * (0.6 + 0.8 * r()));   // twigs a few years, a 2 px branch about 15 to 20, big limbs decades
}
// the trunk: from the base up the thickest child each time
function trunkPath(sk) { const set = new Set(); let i = 0; while (i >= 0) { set.add(i); const k = sk.nodes[i].kids; if (!k.length) break; i = k.reduce((a, b) => sk.nodes[b].r > sk.nodes[a].r ? b : a); } return set; }

export function drawDecay(t, o) {
  const sk = treeSkeleton(t), N = sk.nodes, R = rng((t.seed * 131 + 17) | 0), oak = t.sp === "oak";
  const life = lives(sk, t.seed), trunk = trunkPath(sk);
  const lying = o.fell != null && o.dead >= o.fell, down = lying ? o.dead - o.fell : 0, standYrs = lying ? o.fell : o.dead;
  const logLife = o.life || (oak ? 50 : 30), rot = Math.min(1, down / logLife);
  // the top of a snag snaps off at some point (pines more often, and sooner)
  const snapAt = (oak ? 12 + R() * 20 : 4 + R() * 10), snapH = sk.H * (0.4 + R() * 0.4), snapped = !o.roots && standYrs > snapAt;
  // each limb's depth (toward you or away), so the crown has a body when it lies down
  const depth = new Float32Array(N.length), limbK = new Float32Array(N.length);
  const trunkX = up => { let best = 0, bd = 1e9; for (const i of trunk) { const d = Math.abs(N[i].up - up); if (d < bd) { bd = d; best = N[i].x; } } return best; };
  for (let i = 0; i < N.length; i++) { const n = N[i]; if (trunk.has(i)) { limbK[i] = 0; continue; } const p = n.p >= 0 ? n.p : 0; limbK[i] = trunk.has(p) ? (R() * 2 - 1) : limbK[p]; depth[i] = limbK[i] * Math.abs(n.x - trunkX(n.up)) * 1.1; }
  // which pieces are still there
  const gone = new Uint8Array(N.length), crushed = new Uint8Array(N.length);
  const ca = Math.cos(o.ang || 0), sa = Math.sin(o.ang || 0), vx = -sa, vy = ca;
  // what was already gone before it fell (by the wood's own clock, and a snapped top)
  const gStand = new Uint8Array(N.length);
  for (let i = 0; i < N.length; i++) { const n = N[i]; if ((n.p >= 0 && gStand[n.p]) || (!trunk.has(i) && standYrs > life[i]) || (snapped && n.up > snapH)) gStand[i] = 1; }
  // ---- how far over it lies (Dec 18) ----
  // alpha: 0 standing, 90° flat. Falling, it lands on the limbs on that side: thin ones snap, but a thick limb can
  // hold it up, propped at an angle, until that limb rots and gives way; then it drops to the next one, and in the
  // end lies flat. A limb that would hold it steeper than about 70° breaks in the fall, and thinner ones mostly do. A tree that catches in a
  // neighbour's crown leans there (o.hang: {d, h, years}: the neighbour's distance and the height it catches at)
  // until its branches rot enough to let go.
  const hu0 = i => N[i].x * ca + depth[i] * sa, touch = i => Math.atan2(N[i].up, hu0(i));   // the lean at which node i reaches the ground
  const rT = oak ? 2.6 : 3.2, brokeInFall = new Uint8Array(N.length);
  let alpha = 0;
  if (lying) {
    alpha = Math.PI / 2;
    for (let i = 0; i < N.length; i++) {
      if (trunk.has(i) || gStand[i] || N[i].r < rT || hu0(i) <= 0) continue;
      // the force of the fall breaks a limb that would hold it steeper than about 70°, and most others too:
      // the thicker the limb, the better its chance of holding
      if (touch(i) < 1.22 || hsh(i, t.seed) > (N[i].r - rT) / 3.5) { brokeInFall[i] = 1; continue; }
      // a limb bearing the tree's weight gives way far sooner than it would rot on its own
      if (down <= Math.max(2, (life[i] - standYrs) * 0.3)) alpha = Math.min(alpha, touch(i));
    }
    if (o.hang && down < o.hang.years) alpha = Math.min(alpha, Math.atan2(o.hang.d, o.hang.h));
    if (o.rest && o.rest.a > o.rest.h) alpha = Math.min(alpha, Math.acos(o.rest.h / o.rest.a));   // lying across a boulder or an older log
  }
  const sA = Math.sin(alpha), cA = Math.cos(alpha);
  const place = i => { const n = N[i], E = n.x, S = depth[i] * sA, hu = E * ca + S * sa, hv = E * vx + S * vy;
    const along = n.up * sA + hu * cA, h = n.up * cA - hu * sA;
    return { gx: ca * along + vx * hv, gy: sa * along + vy * hv, h }; };
  const pos = N.map((n, i) => place(i));
  for (let i = 0; i < N.length; i++) {
    const n = N[i]; if (gStand[i] || (n.p >= 0 && gone[n.p])) { gone[i] = 1; continue; }
    if (lying && !trunk.has(i) && (brokeInFall[i] || pos[i].h < -1.5)) { crushed[i] = 1; gone[i] = 1; continue; }
    const age = standYrs + down * (lying ? (pos[i].h < 2 ? 1.6 : 0.8) : 0);
    if (!trunk.has(i) && age > life[i]) gone[i] = 1;
    if (lying && trunk.has(i) && rot > 0.75 && n.up > sk.H * (1.2 - rot)) gone[i] = 1;   // the last of the log crumbles from the top end
  }
  // ---- draw ----
  const pts = N.map((n, i) => ({ x: pos[i].gx, y: pos[i].gy - Math.max(0, pos[i].h) * (1 - 0.2 * sA), z: lying ? Math.max(0, pos[i].h) : (depth[i] || 0) }));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < N.length; i++) if (!gone[i]) { const m = N[i].r + 8; x0 = Math.min(x0, pts[i].x - m); x1 = Math.max(x1, pts[i].x + m); y0 = Math.min(y0, pts[i].y - m); y1 = Math.max(y1, pts[i].y + m); }
  const debrisR = Math.max(20, sk.H * 0.45); x0 = Math.min(x0, -debrisR - 10); x1 = Math.max(x1, debrisR + 10); y0 = Math.min(y0, -debrisR * 0.5 - 30); y1 = Math.max(y1, debrisR * 0.5 + 8);
  if (o.roots && lying) { const pr = Math.max(14, N[0].r * 3.2); x0 = Math.min(x0, -pr * 1.4); x1 = Math.max(x1, pr * 1.4); y0 = Math.min(y0, -pr * 1.6); y1 = Math.max(y1, pr); }
  x0 = Math.floor(x0); y0 = Math.floor(y0); const W = Math.ceil(x1 - x0), H = Math.ceil(y1 - y0);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), im = g.createImageData(W, H), d = im.data, zb = new Float32Array(W * H).fill(-1e9);
  const put = (x, y, c, z, a = 255) => { x = Math.round(x - x0); y = Math.round(y - y0); if (x < 0 || y < 0 || x >= W || y >= H) return; const k = y * W + x; if (z < zb[k]) return; zb[k] = z; d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = a; };
  const greyT = Math.min(1, standYrs / 6 + down / 10), bark = BARK[t.sp];
  const woodCol = (k, x, y) => { let c = mix(mix(bark[k], GREY[k], greyT), ROT[k], Math.max(0, rot - 0.35) / 0.65);
    if (lying && rot > 0.25 && hsh(x >> 1, y >> 1) < (rot - 0.25) * 1.2) c = MOSS[Math.min(3, k)];
    if (!lying && standYrs > 3 && hsh(x >> 2, (y >> 3) + 5) < Math.min(0.5, standYrs / 40)) c = GREY[Math.min(4, k + 1)];   // bark falling off in plates
    return c; };
  // shadows: on the ground under everything
  if (!lying) { for (let y = -4; y <= 4; y++) for (let x = -Math.round(sk.H * 0.12) - 6; x <= Math.round(sk.H * 0.12) + 6; x++) if ((x / (sk.H * 0.12 + 6)) ** 2 + (y / 4) ** 2 < 1) put(x + 4, y + 1, [20, 26, 14], -1e8, 80); }
  const seg = (a, b, r1, r2, zBase, colFn) => {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, m = Math.max(r1, r2) + 1;
    for (let y = Math.floor(Math.min(a.y, b.y) - m); y <= Math.max(a.y, b.y) + m; y++) for (let x = Math.floor(Math.min(a.x, b.x) - m); x <= Math.max(a.x, b.x) + m; x++) {
      let q = ((x + 0.5 - a.x) * dx + (y + 0.5 - a.y) * dy) / L2; q = Math.max(0, Math.min(1, q));
      const qx = a.x + dx * q, qy = a.y + dy * q, rr = r1 + (r2 - r1) * q, dd = Math.hypot(x + 0.5 - qx, y + 0.5 - qy); if (dd > rr) continue;
      const nx = (x + 0.5 - qx) / (rr || 1), ny = (y + 0.5 - qy) / (rr || 1), lit = -0.45 * nx - 0.6 * ny + 0.65 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let k = Math.max(0, Math.min(4, Math.floor((0.5 + 0.5 * lit) * 5 + (hsh(x, y) - 0.5) * 0.6))); if (dd / rr > 0.85) k = Math.max(0, k - 2);
      put(x, y, colFn(k, x, y), zBase + (a.z + (b.z - a.z) * q) + (1 - dd / (rr + 0.01)) * 2);
    } };
  // a log sinks as it rots: drawn flatter and wider
  const flat = lying ? 1 + rot * 0.5 : 1;
  for (let i = 1; i < N.length; i++) {
    const n = N[i]; if (gone[i] || n.p < 0) continue; const p = n.p;
    const A = pts[p], B = pts[i], r1 = N[p].r * flat, r2 = n.r * flat;
    // a lying log's shadow along the ground
    if (lying) seg({ x: A.x + 1, y: pos[p].gy + 2, z: -1e7 }, { x: B.x + 1, y: pos[i].gy + 2, z: -1e7 }, r1, r2, -1e7, () => [24, 30, 16]);
    seg(A, B, r1, r2, 0, woodCol);
  }
  // stubs: where a limb has broken off the trunk, a short snapped stub stays on (until the log is well rotted)
  if (rot < 0.55) for (let i = 1; i < N.length; i++) {
    const n = N[i]; if (!gone[i] || n.p < 0 || !trunk.has(n.p) || gone[n.p] || n.r < 0.8) continue;
    const A = pts[n.p], B = pts[i], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, k = Math.min(1, (3 + n.r * 2.5) / L);
    seg(A, { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k, z: A.z + (B.z - A.z) * k }, N[n.p].r * 0.6 * flat, Math.max(0.6, n.r * 0.8) * flat, 0, woodCol);
  }
  // leaves: green (a tree blown over alive, its first year), then brown, then gone; a dying standing tree browns at once
  const leafYrs = lying ? (o.leafy ? down : 99) : standYrs;
  if (leafYrs < 2) {
    const col = !lying || leafYrs >= 1 ? BROWN : LEAF[t.sp], lr = rng(t.seed * 31 + 7);
    for (let i = 0; i < N.length; i++) { if (gone[i] || !N[i].leafy || lr() > (oak ? 0.55 : 0.5)) continue; const c = pts[i], rr = oak ? 5 : 3.5;
      for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) { const q = Math.hypot(x, y * 1.2) / rr; if (q > 1 || (q > 0.7 && hsh(Math.round(c.x + x), Math.round(c.y + y)) > 0.5)) continue;
        put(c.x + x, c.y + y, col[q > 0.7 || y > rr * 0.3 ? 0 : y < -rr * 0.3 ? 2 : 1], c.z + 4 - q); } }
  }
  // the root plate of a tree blown over alive: a disc of soil and roots stood on edge at the base
  if (o.roots && lying) {
    const pr = Math.max(14, N[0].r * 3.2) * Math.max(0.3, 1 - down / 25), vx = -sa, vy = ca;
    for (let s = -pr; s <= pr; s += 0.5) for (let h = 0; h <= pr * 1.3; h += 0.5) {
      const q = Math.hypot(s / pr, (h - pr * 0.6) / (pr * 0.7)); if (q > 1 + 0.12 * (hsh(Math.round(s), Math.round(h)) - 0.5)) continue;
      const x = -ca * 3 + vx * s, y = -sa * 3 + vy * s - h * 0.8, k = q > 0.85 ? 0 : hsh(Math.round(x), Math.round(y)) > 0.5 ? 1 : 2;
      put(x, y, hsh(Math.round(x) >> 1, Math.round(y)) > 0.85 ? BARK[t.sp][2] : SOIL[k], h * 0.5 + (sa > 0 ? -2 : 2));
    }
  }
  // fallen pieces at the foot of a snag: limbs that broke off in the last several years lie around its base
  if (!lying || down < 15) {
    const dr = rng(t.seed * 53 + 1);
    for (let i = 1; i < N.length; i++) { const n = N[i]; if (!gone[i] || crushed[i] || n.r < 1.4 || (n.p >= 0 && gone[n.p])) { dr(); dr(); dr(); continue; }
      const broke = Math.min(life[i], snapped && n.up > snapH ? snapAt : 1e9), since = standYrs - broke;
      const a = dr() * 6.283, dist = 6 + dr() * debrisR, len = Math.min(sk.H * 0.4, n.r * 9 + 6), a2 = dr() * 6.283;
      if (since < 0 || since > 8 + n.r * 2) continue;
      const bx = Math.cos(a) * dist, by = Math.sin(a) * dist * 0.5 + 2;
      seg({ x: bx, y: by, z: -5e6 }, { x: bx + Math.cos(a2) * len, y: by + Math.sin(a2) * len * 0.5, z: -5e6 }, Math.min(4, n.r * 0.8), Math.max(0.6, n.r * 0.4), -5e6, (k, x, y) => mix(GREY[k], ROT[k], Math.min(1, since / 10)));
    }
  }
  g.putImageData(im, 0, 0);
  return { cv, ox: -x0, oy: -y0, lean: Math.round(alpha * 180 / Math.PI), gone: gone.reduce((a, b) => a + b, 0), total: N.length };
}
