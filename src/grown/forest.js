// ─── The grown land's forest (Dec 17) ─────────────────────────────────────────
// White oaks and loblolly pines growing on the grown ground, one step a year (in the game, one real
// day is one year). Each tree is simulated simply (height, crown size, crown base, lean, vigour);
// its drawing is grown to fit those numbers (treeArt.js). From the Grove and Land grower tools:
// trees compete for light, seed into openings (acorns drop close, but jays and squirrels carry some
// far; pine seed blows further), and fire, storms, lightning, ice, beetles, droughts and floods thin
// them. Positions are in world pixels (a 32 px tile; 1 px of tree art = 1 px of world).
import { ground } from "./ground.js";

export const SPX = {
  // (Dec 17, spread out to the player's scale: trees stand about 3 times as far apart as before for their size;
  // oaks spread wide like open-grown oaks, about as wide as they're tall or wider; pines stay narrow, so pine woods are open)
  oak:  { maxH: 200, hg: 5.5, rg: 5.5, maxR: 170, tol: 0.28, need: 0.18, life: 320, seedAge: 25, seeds: 0.6, throw: 80, ratioOpen: 0.75, roots: 0.5 },
  pine: { maxH: 236, hg: 8.5, rg: 2.1, maxR: 64, tol: 0.5, need: 0.7, life: 170, seedAge: 16, seeds: 0.7, throw: 220, ratioOpen: 0.55, roots: 0.6 },
};
const EV = { fire: 15, storm: 35, lightning: 9, ice: 22, beetles: 22 }; // about once in this many years
const MAX_TREES = 6000;
const gr = Math.random;
const gd = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function newForest(seed = 7) { return { v: 2, seed, year: 0, trees: [], logs: [], nid: 1, log: [], lastAt: Date.now() }; }
export const worldW = () => ground.GW * ground.CS, worldH = () => ground.GH * ground.CS;

// ---- a grid of trees, so each tree only looks at its neighbours ----
const CELL = 256;
let grid = null;
function buildGrid(f) {
  grid = new Map();
  for (const t of f.trees) add(t);
}
function add(t) { const k = Math.floor(t.x / CELL) + "," + Math.floor(t.y / CELL); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(t); }
function* near(x, y, r) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) { const a = grid.get(gx + "," + gy); if (a) yield* a; }
}

export function plant(f, sp, x, y, age = 0) {
  const t = { id: f.nid++, sp, x: Math.round(x), y: Math.round(y), age, H: 6, R: 3, base: 0, lean: 0, vig: 1, weak: 0, dead: 0, seed: 1 + Math.floor(gr() * 998) };
  f.trees.push(t); if (grid) add(t); return t;
}
export function plantFew(f) {
  const W = worldW(), H = worldH(), spot = () => { for (let k = 0; k < 300; k++) { const x = 200 + gr() * (W - 400), y = 200 + gr() * (H - 400); if (ground.okSpot(x, y)) return [x, y]; } return [W / 2, H / 2]; };
  for (let i = 0; i < 3; i++) { plant(f, "oak", ...spot()); plant(f, "pine", ...spot()); }
}

// light reaching a tree's crown: shaded by taller neighbours whose crowns overlap it, more from the south
function lightAt(t) {
  let sh = 0;
  for (const o of near(t.x, t.y, t.R + 180)) {
    if (o === t || o.dead > 2) continue; const d = gd(t, o); const over = (t.R + o.R - d) / Math.max(4, Math.min(t.R, o.R) * 2); if (over <= 0) continue;
    const taller = (o.H - t.H * 0.85) / Math.max(10, o.H); if (taller <= 0) continue; const south = o.y > t.y ? 1.25 : 0.85;
    sh += Math.min(1, over) * Math.min(1, taller * 1.6) * 0.75 * south * (o.dead ? 0.3 : 1);
  }
  return Math.max(0.03, 1 - sh);
}
// light on the forest floor: every crown nearby lets through part of the light, so a closed stand is
// dark between its crowns too (oak seedlings get by in that shade; pine seedlings need an opening)
function groundLight(x, y) {
  let L = 1;
  for (const o of near(x, y, 250)) { if (o.dead > 2 || o.H < 12) continue; const d = Math.hypot(x - o.x, y - o.y), r = o.R * 1.4 + 10; if (d >= r) continue; const q = 1 - (d / r) ** 2; L *= 1 - 0.6 * q * (o.dead ? 0.3 : 1) * Math.min(1, o.H / 60); }
  return L;
}

function disturb(f, say) {
  const live = f.trees.filter(t => !t.dead);
  // a ground fire, in one part of the land: it starts where fallen needles and leaves have built up under a
  // grown stand, kills small trees (a burned young oak usually sprouts again from its roots), and burns
  // the grass and topsoil, leaving the ground bare for a few years
  if (gr() < 1 / EV.fire) {
    const big = live.filter(t => t.H > 70), c = big[Math.floor(gr() * big.length)];
    if (c && [...near(c.x, c.y, 520)].filter(t => !t.dead && t.H > 70).length >= 4) {
      const cv = ground.coverAt(c.x, c.y), r = (340 + gr() * 340) * (0.7 + 0.6 * Math.max(cv.g, cv.s)); let k = 0;   // (grass and briars carry it further)
      for (const t of near(c.x, c.y, r)) {
        if (t.dead || gd(t, c) > r) continue; const small = t.H < (t.sp === "pine" ? 40 : 38);   // (Dec 17: young loblollies die in fires easily; young oaks burn back and sprout again)
        if (small && gr() < (t.sp === "oak" ? 0.45 : 0.6)) { if (t.sp === "oak" && gr() < 0.7) { t.H = 6; t.R = 3; t.base = 0; } else t.dead = 1; k++; }
      }
      ground.burn(c.x, c.y, r); burnLogs(f, c.x, c.y, r); say(`a ground fire burned through${k ? `, killing ${k} young tree${k > 1 ? "s" : ""}` : ""}`);
    }
  }
  // a windstorm: tall trees blow over, leaving gaps
  // (Dec 17: a storm tears through a strip of the land, not the whole map at once)
  if (gr() < 1 / EV.storm) {
    const a = gr() * Math.PI, cx = gr() * worldW(), cy = gr() * worldH(), w = 300 + gr() * 500, sa = Math.sin(a), ca = Math.cos(a); let k = 0;
    for (const t of live) if (!t.dead && Math.abs((t.x - cx) * sa - (t.y - cy) * ca) < w / 2 && gr() < Math.max(0, (t.H - 120) / 400) * 2.5) { t.dead = 1; t.blown = a + Math.PI / 2 + (gr() - 0.5) * 0.6; k++; }   // (blown over, roots and all, downwind)
    if (k) say(`a windstorm tore through, blowing down ${k} tall tree${k > 1 ? "s" : ""}`);
  }
  // lightning: as often as there are grown trees to draw it, a tall one a little more likely
  const tall = live.filter(t => t.H > 40);
  if (gr() < tall.length / 30 / EV.lightning) { let tot = 0; for (const o of tall) tot += o.H; let pick = gr() * tot, t = tall[0]; for (const o of tall) { pick -= o.H; if (pick <= 0) { t = o; break; } } if (gr() < 0.5) { t.dead = 1; say(`lightning killed a tall ${t.sp}`); } else t.R *= 0.7; /* (scarred: not worth a line in the log on a land this big) */ }
  // an ice storm: limbs snap, crowns shrink
  // (Dec 17: loblolly is known for snapping under ice; oaks mostly lose some limbs)
  if (gr() < 1 / EV.ice) {
    let k = 0;
    for (const t of live) {
      if (t.sp === "oak") { t.R *= 0.85 + gr() * 0.1; continue; }
      t.R *= 0.6 + gr() * 0.15;
      if (t.H > 50 && gr() < 0.12) { if (gr() < 0.4) { t.dead = 1; k++; } else { t.H *= 0.75; t.base = Math.min(t.base, t.H * 0.6); } }
    }
    say(`an ice storm broke limbs all over${k ? ` and snapped ${k} pine${k > 1 ? "s" : ""}` : ""}`);
  }
  // pine beetles: a patch of crowded pines dies (twice as likely in a dry year, when pines are stressed)
  if (gr() < (ground.yearR < 0.88 ? 2 : 1) / EV.beetles) {
    const p = live.filter(t => t.sp === "pine" && t.H > 60);
    if (p.length > 3) { const c = p[Math.floor(gr() * p.length)]; let k = 0; for (const t of near(c.x, c.y, 160)) if (t.sp === "pine" && !t.dead && t.H > 60 && gd(t, c) < 160 && gr() < 0.7) { t.dead = 1; k++; } if (k) say(`pine beetles killed ${k} pine${k > 1 ? "s" : ""}`); }
  }
}

// One year for the trees and the ground
export function year(f) {
  f.year++; buildGrid(f);
  const say = m => { f.log.unshift(`Year ${f.year}: ${m}`); f.log = f.log.slice(0, 6); };
  // this year's rain: droughts kill seedlings on dry ground and slow growth; a very wet year floods the creeks
  const wr = ground.newYear(), fl = ground.flood(); let killD = 0, killF = 0;
  for (const t of f.trees) {
    if (t.dead) continue;
    if (ground.inFlood(t.x, t.y) && gr() < (t.H < 30 ? 0.6 : 0.03)) { t.dead = 1; killF++; continue; }
    const th = ground.thirst(t.x, t.y); if (t.H < 20 && th > 0.25 && gr() < th * (t.sp === "oak" ? 0.4 : 0.5)) { t.dead = 1; killD++; }
  }
  if (ground.yearKind === "drought") say(`a drought${killD ? `: ${killD} seedling${killD > 1 ? "s" : ""} dried out` : ""}`);
  if (fl > 0.002) say(`the creeks flooded${killF ? `, drowning ${killF} young tree${killF > 1 ? "s" : ""}` : ""}`);
  disturb(f, say);
  const W = worldW(), Hh = worldH();
  for (const t of [...f.trees]) {
    if (t.dead) {
      // (Dec 17) a dead tree stands as a snag (a pine about 5 to 15 years, an oak 10 to 30) until its base rots
      // through and it falls; a tree blown over in a storm goes down at once, roots and all
      t.dead++; if (!t.snagYears) t.snagYears = t.sp === "pine" ? 5 + gr() * 10 : 10 + gr() * 20;
      if (t.blown != null || t.dead > t.snagYears) fall(f, t);
      continue;
    }
    const s = SPX[t.sp]; t.age++; const L = lightAt(t); t.vig = L;
    // height: pines race for full sun, oaks get by in shade; the ground and this year's water set how fast
    const want = Math.pow(L, t.sp === "pine" ? 1.4 : 0.6) * ground.fit(t.sp, t.x, t.y) * (1 - 0.6 * ground.thirst(t.x, t.y));
    t.H = Math.min(s.maxH, t.H + s.hg * want * (1 - t.H / s.maxH * 0.85));
    // (Dec 17) an oak seedling in deep shade waits, small, for decades (a seedling bank), and shoots up when a gap opens
    const bank = t.sp === "oak" && L < 0.3 && t.H < 30;
    if (bank) t.H = Math.min(t.H, 18);
    // crown: spreads until it nearly touches a neighbour as tall as it (crown shyness), leaning to the open side
    let cap = s.maxR * Math.min(1, 0.25 + t.H / s.maxH), freeL = 99, freeR = 99;
    for (const o of near(t.x, t.y, 360)) {
      if (o === t || o.dead > 2 || o.H < t.H * 0.6) continue; const d = gd(t, o); const room = d - o.R - 2;
      if (Math.abs(o.y - t.y) < d * 0.8) { if (o.x < t.x) freeL = Math.min(freeL, room); else freeR = Math.min(freeR, room); }
      cap = Math.min(cap, Math.max(5, room + (o.H > t.H * 1.15 ? -4 : o.R * 0.15)));
    }
    t.R = Math.min(cap, t.R + s.rg * Math.pow(L, 0.7)); t.lean = Math.max(-20, Math.min(20, (Math.min(freeR, 60) - Math.min(freeL, 60)) * 0.35));
    // shaded lower branches die: the crown base only rises (an oak keeps at least a quarter of its height as clear trunk)
    const ratio = Math.min(t.sp === "oak" ? 0.72 : 0.92, s.ratioOpen * (0.55 + 0.45 * L) + (t.H < 40 ? 0.3 : 0)); t.base = Math.max(t.base, t.H * (1 - ratio));
    // starving or old: dies, stands as a snag for a few years, then falls
    if (L < s.tol * 0.6) t.weak++; else t.weak = Math.max(0, t.weak - 1);
    if (t.weak > (t.sp === "oak" ? (bank ? 70 : 22) : 6) || t.age > s.life * (0.85 + gr() * 0.3)) t.dead = 1;
    // seeds: they sprout where there's enough light on the ground and the ground suits them
    if (t.age >= s.seedAge && L > (t.sp === "oak" ? 0.12 : 0.35) && f.trees.length < MAX_TREES) {
      let n = s.seeds * L * gr() * 2 * Math.min(1.25, wr);
      while (n-- >= 1) {
        const a = gr() * Math.PI * 2, r = t.sp === "oak" && gr() < 0.2 ? 200 + gr() * 700 : s.throw * (0.3 + gr());
        const x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r;
        if (x < 70 || x > W - 70 || y < 70 || y > Hh - 70) continue;
        // (a seedling can't take hold close to a grown tree: its roots have the water and soil; pines' more than oaks')
        // (Dec 17: acorns sprout in the forest floor's litter and shade; it's pine seedlings that need bare, open ground, so a big pine's root zone holds back an oak seedling much less)
        let close = false; for (const o of near(x, y, 145)) if (!o.dead && Math.hypot(o.x - x, o.y - y) < Math.max(30, o.H * SPX[o.sp].roots * (t.sp === "oak" && o.sp === "pine" ? 0.3 : 1))) { close = true; break; }
        if (f.door && Math.hypot(x - (f.door.c + 0.5) * 32, y - (f.door.r + 1) * 32) < 72) continue; // (the doorway stays clear)
        // (Dec 17) ground cover: pine seed needs bare ground, so grass and above all briar thickets keep it out; acorns get through better
        const cv = ground.coverAt(x, y); if (gr() > (t.sp === "pine" ? 1 - 0.15 * cv.g - 0.6 * cv.s - 0.4 * cv.u : 1 - 0.3 * cv.s - 0.2 * cv.u)) continue;
        if (close || logOn(f, x, y) || ground.boulderAt(x, y) || ground.inFlood(x, y) || groundLight(x, y) < s.need || gr() > ground.fit(t.sp, x, y)) continue;
        plant(f, t.sp, x, y);
      }
    }
  }
  f.trees = f.trees.filter(t => !t.fallen);
  logsYear(f);
  ground.setCanopy(f.trees); ground.setLogs(f.logs); ground.liveYear();
  for (const m of ground.boulderEvents) say(m);
}

// Trees you bump into: only the trunk, thicker on a bigger tree (radius in px)
export function trunkHit(f, px, py) {
  if (!grid) buildGrid(f);
  for (const t of near(px, py, 24)) { const r = 2 + t.H / 22; if (Math.hypot(px - t.x, (py - t.y) * 1.6) < r) return true; }
  return false;
}
export function refreshGrid(f) { buildGrid(f); if (!f.logs) f.logs = []; }

// ---- fallen trees and logs (Corban, Dec 17) ----
// A fallen tree lies as a log as long as the tree was tall, pointing the way it fell: downwind in a storm, otherwise
// toward its more open side. It rots over years (a pine about 20 to 40, an oak about 40 to 60), going grey, then
// mossy and soft, then a low rotten mound, and then it's topsoil. One blown over alive tips up its roots, leaving
// a mound of bare soil where pine seed can take hold. Logs hold soil and add to the topsoil as they rot; fire burns
// them faster. Walking (option B): a big log (over about 60 px long) that's still firm blocks you; small or
// well-rotted logs you can step over, slowly.
// Each: {id, sp, x, y (the base), len, ang (radians; 0 = east, down the screen is +), w (width), age, life, roots, seed}
function fall(f, t) {
  t.fallen = true;
  if (t.H < 25) return;                       // a sapling just rots where it stands
  const ang = t.blown != null ? t.blown : (t.lean >= 0 ? 0 : Math.PI) + (gr() - 0.5) * 2.2;
  const lg = { id: f.nid++, sp: t.sp, x: t.x, y: t.y, len: Math.round(t.H * 0.92), ang, w: Math.max(4, Math.round(3 + t.H / 16)), age: 0,
    life: Math.round(t.sp === "pine" ? 20 + gr() * 20 : 40 + gr() * 25), roots: t.blown != null && t.dead <= 2, seed: t.seed,
    // its crown comes down with it (Dec 17): where the crown starts along it, how wide it was, and how much was left:
    // a live tree blown over brings its whole crown, leaves and all; a snag that stood dead for years has lost its
    // twigs and smaller branches, so only its big limbs come down
    cb: Math.max(0.15, Math.min(0.9, t.base / Math.max(1, t.H))), cr: Math.round(Math.max(6, t.R)), leafy: t.blown != null && t.dead <= 2,
    limbs: t.blown != null && t.dead <= 2 ? 1 : Math.max(0.35, 1 - t.dead / Math.max(1, t.snagYears) * 0.6),
    // (Dec 19) the tree itself, so its decay is drawn from its own grown skeleton (decay.js), and how long it stood dead
    H: Math.round(t.H), R: Math.round(t.R), base: Math.round(t.base), lean: Math.round(t.lean), tage: t.age, fellAt: 0 };
  lg.fellAt = t.blown != null && t.dead <= 2 ? 0 : t.dead;
  // caught in a neighbour: a tall live tree standing in the way it falls can catch it, and it leans there for some
  // years, until its branches let go or the neighbour dies
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let best = null;
  for (const o of near(t.x + ca * t.H * 0.5, t.y + sa * t.H * 0.5, t.H * 0.6)) {
    if (o === t || o.dead || o.H < t.H * 0.55) continue; const dx = o.x - t.x, dy = o.y - t.y, a = dx * ca + dy * sa, side = Math.abs(-dx * sa + dy * ca);
    if (a < t.H * 0.2 || a > t.H * 0.85 || side > Math.max(12, o.R * 0.8)) continue; if (!best || a < best.a) best = { a, o };
  }
  if (best && gr() < 0.5) lg.hang = { d: Math.round(best.a), h: Math.round(Math.min(best.o.H * 0.75, t.H * 0.9)), years: Math.round(3 + gr() * 10), by: best.o.id };
  // lying across a boulder or an older log: raised off the ground there (the highest thing under it holds it up)
  let rest = null;
  for (let k = 0.25; k <= 0.9; k += 0.05) {
    const a = t.H * 0.92 * k, x = t.x + ca * a, y = t.y + sa * a;
    for (const b of ground.boNear(x, y, 40)) { if (Math.hypot(b.x - x, b.y - y) > b.r) continue; const h = b.r * 1.2 * (1 - (b.sink || 0)); if (!rest || Math.acos(Math.min(1, h / a)) < Math.acos(Math.min(1, rest.h / rest.a))) rest = { a: Math.round(a), h: Math.round(h), bo: b.id }; }
    for (const o of f.logs) { if (logDist(o, x, y) > o.w * 0.6) continue; const h = o.w * (1 - logStage(o) * 0.7); if (!rest || Math.acos(Math.min(1, h / a)) < Math.acos(Math.min(1, rest.h / rest.a))) rest = { a: Math.round(a), h: Math.round(h), lg: o.id }; }
  }
  if (rest) lg.rest = rest;
  f.logs.push(lg);
  if (lg.roots) ground.bareSoil(t.x, t.y);    // the tipped-up roots leave bare soil
}
function logsYear(f) {
  for (const lg of f.logs) lg.age++;
  f.logs = f.logs.filter(lg => lg.age < lg.life);
  // a hung tree drops when the tree holding it dies; one resting on a log drops when that log rots away
  const live = new Set(f.trees.filter(t => !t.dead).map(t => t.id)), logIds = new Set(f.logs.map(l => l.id)), boIds = new Set(ground.boulders.map(b => b.id));
  for (const lg of f.logs) {
    if (lg.hang && !live.has(lg.hang.by)) lg.hang.years = Math.min(lg.hang.years, lg.age);
    if (lg.rest && ((lg.rest.lg && !logIds.has(lg.rest.lg)) || (lg.rest.bo && !boIds.has(lg.rest.bo)))) delete lg.rest;
  }
}
// the log's line on the ground, and how far a point is from it (world px)
const logEnd = lg => ({ x: lg.x + Math.cos(lg.ang) * lg.len, y: lg.y + Math.sin(lg.ang) * lg.len });
function logDist(lg, px, py) {
  const e = logEnd(lg), dx = e.x - lg.x, dy = e.y - lg.y, L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - lg.x) * dx + (py - lg.y) * dy) / L2));
  return Math.hypot(px - (lg.x + dx * t), py - (lg.y + dy * t));
}
export const logStage = lg => lg.age / lg.life;   // 0 fresh, 1 gone
// (a tree still hung in a neighbour only blocks you near its base: you can walk under the rest)
export function logBlocks(f, px, py) { return (f.logs || []).some(lg => lg.len > 60 && logStage(lg) < 0.5 && (lg.hang && lg.age < lg.hang.years ? logDist({ ...lg, len: lg.len * 0.3 }, px, py) : logDist(lg, px, py)) < lg.w * 0.6 + 2); }
// (its fallen crown is a tangle to push through while it's fresh)
export function logSlows(f, px, py) { return (f.logs || []).some(lg => logDist(lg, px, py) < lg.w * 0.6 + 4 || (logStage(lg) < 0.25 && lg.cr && crownDist(lg, px, py) < lg.cr * 0.6)); }
function crownDist(lg, px, py) { const t = (1 + (lg.cb || 0.5)) / 2, cx = lg.x + Math.cos(lg.ang) * lg.len * t, cy = lg.y + Math.sin(lg.ang) * lg.len * t; return Math.hypot(px - cx, py - cy); }
export function logOn(f, x, y) { return (f.logs || []).some(lg => logStage(lg) < 0.3 && logDist(lg, x, y) < lg.w * 0.6 + 2); }
export function burnLogs(f, x, y, r) { for (const lg of f.logs || []) if (Math.hypot(lg.x - x, lg.y - y) < r) lg.age += Math.round(lg.life * 0.35); }
