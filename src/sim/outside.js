import { addXp, withBonus, winXp } from "../creatures/leveling.js";
import { levelUpMoves } from "../battle/moves.js";
import { wildLikedDir } from "./likes.js";
import { newId } from "../engine/ids.js";
import { isPassable, isCover } from "../world/tiles.js";
import { atlanta, WORLD_V } from "../world/atlanta.js";
import { zones, zoneKey, zoneOf } from "../world/zones.js";
import { SPECIES, ATLANTA_SPECIES, lifeStage, aStage, isPupa, awakeTime, stageEnds } from "../creatures/species.jsx";
import { wildPupaCell } from "./pupa.js";
import { makeWild, DAY, HOUR, hungerRate } from "../creatures/resident.js";
import { movePlayer } from "./movement.js";
import { incubateCarried, hatchEgg } from "../creatures/breeding.js";
import { PLANT_SPECIES, podPlantId } from "../plants/plants.js";
import { tickStatuses, restoreStamina, canHeal } from "../battle/statuses.js";
import { surfaceOutside, JAR_MAX, jarCount, critterName } from "./critters.js";
import { HELP_DIST, foragersOf } from "./forage.js";
import { vineSunGain, awayBaskGain } from "./home.js";
import { perchBird, wildBirdStep } from "./birds.js";
import { findShelter, shelterPos } from "./shelter.js";
import { firstReaction, noticeRange, byTemper, temperFloat } from "./reactions.js";
import { dietOf } from "../creatures/diet.js";
import { sky, skyAt } from "../world/sky.js";

// ─── Life in the shared world (zones, decided Dec 4) ─────────────────────────
// The world is split into zones by land type (see world/zones.js). Each zone has a
// steady mix of native creatures, set by how well its land suits each species: battling
// and catching don't thin them out, since you can't pick who you meet anyway. Only the
// creatures you release change the wild. You meet them two ways: rustling cover (step in
// to see what's hiding) and creatures out in the open, which react when you get close:
// the bold charge you, the shy run, the rest slip into cover and become a rustle.
const DENSITY = 0.016;  // natives per tile of perfect land (sets each zone's head count)
const MIN_NATIVE = 20;  // even a small zone counts as at least this many (so one you released is about 1 in 20 there)
const MAX_RUSTLES = 4, MAX_WILDS = 5;

// How often a species turns up on a land type (its rarity tier there)
// (a species from elsewhere, like Ramtarug, uses wildLand: the land it could live on if released here)
const landTier = (sp, b) => (SPECIES[sp]?.found || SPECIES[sp]?.biomes || SPECIES[sp]?.wildLand || {})[b] || 0;
function capacity(biomes, sp) {
  const s = SPECIES[sp]; let cap = 0;
  for (const [b, n] of Object.entries(biomes)) cap += n * landTier(sp, b);
  return cap * DENSITY * (s.rarity ?? 1);
}
// A zone's natives: weight per species and the head count (used for the odds of meeting one you released)
const nativeCache = {};
export function natives(zk) {
  if (nativeCache[zk]) return nativeCache[zk];
  const z = zoneOf(zk), w = {}; let sum = 0;
  if (z) for (const sp of ATLANTA_SPECIES) { w[sp] = capacity(z.biomes, sp); sum += w[sp]; }
  return (nativeCache[zk] = { w, sum, total: Math.max(MIN_NATIVE, sum) });
}
// Native here: it makes up a real share of the zone's natives (a few stray tiles of its land don't count)
export const isNative = (zk, sp) => ATLANTA_SPECIES.includes(sp) && (natives(zk).w[sp] || 0) >= 0.03 * natives(zk).sum;
// How well a zone's land suits a species (0–1): its rarity tier on each land type, averaged over the zone
export function suitability(zk, sp) {
  const z = zoneOf(zk); if (!z) return 0;
  let s = 0; for (const [b, n] of Object.entries(z.biomes)) s += n * landTier(sp, b);
  return s / z.size;
}
const SUITS = 0.05; // at least this suitable, and a population you start can grow there
export function makePops() {
  const lv = {};
  for (const z of zones().list) lv[z.key] = Math.max(1, areaPotential(z.key) * 0.5);
  return { v: WORLD_V, zonesV: 1, lv, intro: {}, founded: [], released: [], popsAt: Date.now() };
}
// ─── Zone levels ──────────────────────────────────────────────────────────────
// Each zone has a potential (up to 50): low by your door, high in remote, wild land
// (forest, river, granite, pines). Left alone, a zone's level grows about 2 a day up to
// its potential, then keeps growing more slowly with no cap: half a level a day for the
// next 20, then each 10 more takes twice as long as the last. Battles won and creatures
// caught there knock it back down.
const potentials = {};
const WILD_LAND = { forest: 1, granite: 1, river: 1, shoal: 1, creek: 1, pine: 0.8, kudzu: 0.6, clay: 0.6, meadow: 0.3 };
export function areaPotential(k) {
  if (potentials[k] != null) return potentials[k];
  const w = atlanta(), z = zoneOf(k); if (!z) return 3;
  const d = distFromDoor(z.cx, z.cy), maxD = Math.hypot(w.W, w.H) / 2;
  let tot = 0, wild = 0; for (const [b, n] of Object.entries(z.biomes)) { tot += n; wild += n * (WILD_LAND[b] ?? 0.5); }
  const f = Math.pow(Math.min(1, d / (maxD * 0.85)), 1.15) * (0.7 + 0.4 * (tot ? wild / tot : 0.5));
  return (potentials[k] = d < 20 ? 3 : Math.max(3, Math.min(50, Math.round(2 + 48 * f))));
}
export function levelRate(L, P) {
  if (L < P) return 2;
  const e = L - P;
  return e < 20 ? 0.5 : 0.25 * Math.pow(0.5, (e - 20) / 10);
}
function growLevel(L, P, days) {
  let t = days;
  while (t > 0) { const dt = Math.min(0.25, t), r = levelRate(L, P); L = L < P ? Math.min(P, L + r * dt) : L + r * dt; t -= dt; }
  return L;
}
export const areaLevel = (world, k) => world?.lv?.[k] ?? Math.max(1, areaPotential(k) * 0.5);
// The level where you are (Dec 9): zone levels blended over the tiles within 6 of the spot, nearer
// ones counting more, so levels ramp across a border over about a dozen tiles instead of jumping.
// Deep inside a zone it's just that zone's level.
// (Dec 26, Corban: levels jumped 30-40 across a border when one zone was hunted down and the next
// wasn't) Blended over 14 tiles now, so the change is spread over about 28 tiles of walking.
const BLEND_R = 14;
export function levelAt(world, col, row) {
  const c0 = Math.floor(col), r0 = Math.floor(row); let sum = 0, wsum = 0;
  for (let dr = -BLEND_R; dr <= BLEND_R; dr++) for (let dc = -BLEND_R; dc <= BLEND_R; dc++) {
    const d = Math.hypot(dc, dr); if (d > BLEND_R) continue;
    const w = 1 - d / (BLEND_R + 1); sum += w * areaLevel(world, zoneKey(c0 + dc, r0 + dr)); wsum += w;
  }
  return wsum ? sum / wsum : areaLevel(world, zoneKey(col, row));
}
// A battle won or a creature caught here: the strong are thinned out and young ones fill in
export function disturbArea(world, col, row) {
  const k = zoneKey(col, row), L = areaLevel(world, k);
  const drop = 1 + 0.03 * L, lv = { ...(world.lv || {}), [k]: Math.max(1, L - drop) };
  // (Dec 26) the neighbouring zones feel it too: a third as much (the strong ones roam across)
  for (const nk of zoneOf(k)?.nb || []) lv[nk] = Math.max(1, areaLevel(world, nk) - drop / 3);
  return { ...world, lv };
}
// ─── Creatures you release, and the populations they start (decided Dec 4) ───
// A released creature lives on in the zone where you let it go, as itself. Each time a
// wild creature turns up in that zone there's about a 1-in-(zone's head count) chance it's
// that one. A species that isn't native to the zone starts a population only when a male
// and a female adult of it are both living there, released. On land that suits it, the
// population roughly doubles every week, up to about a fifth of what you meet in the zone,
// and slowly spreads into neighbouring zones of the same kind. On land that doesn't suit
// it, it fades away over about a week. Beating or catching one of them takes one away.
// Releasing a species that's native there only adds that one creature.
const GROW = Math.LN2 / 7; // doubles about weekly while small
const FADE = 0.5;          // on unsuitable land, this share fades away a day
const SPREAD = 0.02;       // each day, this share of a zone's number moves into each same-kind neighbour that suits it
const GONE = 0.3;          // below this, there are none left
const FOUNDERS = 2;        // a new population starts at this many (the young of the pair)
const introCap = zk => 0.25 * natives(zk).total; // a fifth of the encounters at most
export const releasedZone = r => r.zone || zoneKey(r.homeCol ?? r.col, r.homeRow ?? r.row);
// Pairs of released adults (one male, one female) of a non-native species, living in the same zone, start a population there (once per pair)
function foundPops(world) {
  const groups = {};
  for (const r of world.released || []) {
    if (r.isEgg || lifeStage(r).id !== "adult") continue;
    const zk = releasedZone(r); if (isNative(zk, r.species)) continue;
    ((groups[zk + "|" + r.species] ||= { zk, sp: r.species, M: [], F: [] })[r.sex === "M" ? "M" : "F"]).push(r.id);
  }
  let intro = world.intro || {}, founded = world.founded || [];
  for (const g of Object.values(groups)) {
    for (let i = 0; i < Math.min(g.M.length, g.F.length); i++) {
      const tag = `${g.zk}|${g.sp}|${g.M[i]}|${g.F[i]}`; if (founded.includes(tag)) continue;
      founded = [...founded, tag];
      intro = { ...intro, [g.zk]: { ...intro[g.zk], [g.sp]: Math.max(FOUNDERS, intro[g.zk]?.[g.sp] || 0) } };
    }
  }
  return { ...world, intro, founded };
}
function stepIntro(intro, dt) {
  const next = {}, add = (zk, sp, v) => { (next[zk] ||= {})[sp] = (next[zk][sp] || 0) + v; };
  for (const [zk, spp] of Object.entries(intro)) for (const [sp, n] of Object.entries(spp)) {
    if (suitability(zk, sp) >= SUITS) {
      const cap = introCap(zk);
      add(zk, sp, n + GROW * n * (1 - n / cap) * dt);
      if (n >= 1) for (const nk of zoneOf(zk)?.nb || []) if (zoneOf(nk).kind === zoneOf(zk).kind && suitability(nk, sp) >= SUITS) { add(nk, sp, SPREAD * n * dt); add(zk, sp, -SPREAD * n * dt); }
    } else add(zk, sp, n - FADE * n * dt);
  }
  for (const zk of Object.keys(next)) { for (const sp of Object.keys(next[zk])) if (next[zk][sp] < GONE && !(intro[zk]?.[sp] == null && next[zk][sp] > 0)) delete next[zk][sp]; if (!Object.keys(next[zk]).length) delete next[zk]; }
  return next;
}
const WILD_WINS_PER_DAY = 3;
// While you're away: introduced populations change, zone levels grow, and creatures you released grow older
export function regrowPops(world, now = Date.now(), speed = 1) {
  const days = Math.max(0, (now - (world.popsAt || now)) * speed / DAY);
  if (days <= 0) return foundPops(world);
  world = foundPops(world);
  let intro = world.intro || {};
  for (let t = Math.min(days, 60); t > 0; t -= 0.25) intro = stepIntro(intro, Math.min(0.25, t));
  const lv = {};
  for (const z of zones().list) lv[z.key] = growLevel(areaLevel(world, z.key), areaPotential(z.key), days);
  // (Dec 26, Corban) Creatures wander between neighbouring zones, so levels even out across borders:
  // each day a zone moves about a quarter of the way toward the average of its neighbours
  for (let t = Math.min(days, 30); t > 0; t -= 0.25) {
    const k = 0.25 * Math.min(0.25, t), next = {};
    for (const z of zones().list) { const nb = (z.nb || []).filter(n => lv[n] != null); if (!nb.length) { next[z.key] = lv[z.key]; continue; }
      const avg = nb.reduce((a, n) => a + lv[n], 0) / nb.length; next[z.key] = Math.max(1, lv[z.key] + (avg - lv[z.key]) * k); }
    Object.assign(lv, next);
  }
  const gone = [], released = [];
  for (const r0 of world.released || []) {
    const age = r0.age + days * DAY; if (age >= r0.maxAge) { gone.push({ id: r0.id, cause: "old age" }); continue; }
    let r = { ...r0, age, stageId: lifeStage({ ...r0, age }).id };
    // Living wild (Dec 13): each day it gets the XP of about 3 wins against creatures at its zone's level
    // (its stage's XP bonus too), so it climbs fast below the zone and slowly above it, learning moves as
    // it goes. Below the zone's level, life is risky: about 1% a day for each level it's short (up to
    // 10%) of losing a fight and dying; at or above the zone's level it's safe.
    const L = lv[releasedZone(r)] ?? areaLevel(world, releasedZone(r)), short = L - (r.level || 1);
    if (short > 0 && Math.random() > Math.pow(1 - Math.min(0.1, 0.01 * short), days)) { gone.push({ id: r.id, cause: "battle" }); continue; }
    const g = addXp(r, withBonus(r, winXp(L)) * WILD_WINS_PER_DAY * days), up = levelUpMoves(r, g.level);
    r = { ...r, xp: g.xp, level: g.level, moves: up.moves };
    released.push(r);
  }
  return { ...world, intro, popsAt: now, lv, released, releasedGone: [...(world.releasedGone || []), ...gone] };
}
// Old saves (16×16 areas with numbers that went up and down): natives are now steady, so the
// numbers go; each zone's level starts from the old levels of the land it covers
export function migrateToZones(world) {
  if (!world || world.zonesV) return world;
  const z = zones(), lv = {}, sum = {}, n = {};
  for (let i = 0; i < z.grid.length; i++) {
    const x = i % z.W, y = (i - x) / z.W, old = world.lv?.[Math.floor(x / 16) + "," + Math.floor(y / 16)];
    if (old == null) continue; const k = "z" + z.grid[i]; sum[k] = (sum[k] || 0) + old; n[k] = (n[k] || 0) + 1;
  }
  for (const zz of z.list) lv[zz.key] = n[zz.key] ? sum[zz.key] / n[zz.key] : Math.max(1, areaPotential(zz.key) * 0.5);
  const released = (world.released || []).map(r => ({ ...r, zone: releasedZone(r) }));
  const { pops, popsV2, rareV, ...rest } = world;
  return foundPops({ ...rest, zonesV: 1, lv, intro: {}, founded: [], released });
}
// Which species you'd meet on this tile: the zone's natives plus any population you started,
// weighted by how well the tile itself suits each
function pickSpecies(world, col, row) {
  const w = atlanta(), zk = zoneKey(col, row), b = w.biome[Math.floor(row)]?.[Math.floor(col)];
  const L = areaLevel(world, zk), nat = natives(zk).w, intro = world.intro?.[zk] || {};
  const list = [...new Set([...Object.keys(nat), ...Object.keys(intro)])];
  // (outside its active time a species turns up a quarter as often: Dec 6)
  const day = sky("out").day;
  const weights = list.map(sp => L < (SPECIES[sp]?.minAreaLevel || 0) ? 0 : ((nat[sp] || 0) + (intro[sp] || 0)) * (landTier(sp, b) > 0 ? 1 + 2 * landTier(sp, b) : 0.15) * (awakeTime({ species: sp }, day) ? 1 : 0.25));
  const total = weights.reduce((a, x) => a + x, 0); if (total < 0.05) return null;
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}
// One you released, turning up here instead: each has about a 1-in-(zone's head count) chance
function pickReleased(world, col, row, skip) {
  const zk = zoneKey(col, row), here = (world.released || []).filter(r => releasedZone(r) === zk);
  if (!here.length) return null;
  const intro = Object.values(world.intro?.[zk] || {}).reduce((a, x) => a + x, 0);
  const total = natives(zk).total + intro + here.length, free = here.filter(r => !skip(r.id));
  if (!free.length || Math.random() >= free.length / total) return null;
  return free[Math.floor(Math.random() * free.length)];
}
// ─── Families and groups in the wild (part 8, Dec 7) ──────────────────────────
// - A grown Possumbra mother carries 1–3 young on her back half the time (a Shoalclaw mother
//   1–3 under her, 4 times in 10). They ride along; beat or catch her and they jump off and run.
// - Duskhowl go about in pairs or packs of 2–4 (any ages). Scuffinch in pairs (a male and a
//   female); grown Thrummet in choruses of 2–4. The rest go alone.
// Members keep near the first one, react together, and come to each other's defence (App.jsx).
export function familyOf(world, wd, map) {
  const sp = wd.species, st = lifeStage(wd).id, grown = st === "adult" || st === "elder";
  // (one of the wanted stage: an age picked inside that stage)
  const ends = SPECIES[sp]?.stageEnds || stageEnds({ species: sp });
  const span = { baby: [0.1, 0.45].map(k => k * ends[0]), adult: [ends[1] + 0.1 * (ends[2] - ends[1]), ends[2] - 0.05 * (ends[2] - ends[1])] };
  const pick = (want, sex) => {
    const sp0 = want && span[want[0]], f = sp0 ? sp0[0] + Math.random() * (sp0[1] - sp0[0]) : null;
    const m = wildAt(world, wd.col, wd.row, sp, f); return m ? { ...m, ...(sex ? { sex } : {}), asleep: !!wd.asleep && !awakeTime(m, sky("out").day), mood: null } : null;
  };
  const place = m => { for (let i = 0; i < 12; i++) { const a = Math.random() * Math.PI * 2, d = 0.7 + Math.random() * 1; const col = wd.col + Math.cos(a) * d, row = wd.row + Math.sin(a) * d; if (isPassable(map, col, row)) return { ...m, col, row, dcol: 0, drow: 0 }; } return null; };
  const ride = (k) => { if (!(grown && wd.sex === "F" && Math.random() < k)) return null; const n = 1 + Math.floor(Math.random() * 3), r = []; for (let i = 0; i < n; i++) { const b = pick(["baby"]); if (b) r.push(b); } return r.length ? r : null; };
  if (sp === "possumbra" || sp === "shoalclaw") { const r = ride(sp === "possumbra" ? 0.5 : 0.4); return { lead: r ? { ...wd, riders: r } : wd, more: [] }; }
  let more = [], kind = null;
  if (sp === "duskhowl") { const roll = Math.random(), n = roll < 0.5 ? 1 : roll < 0.8 ? 2 : 3; kind = "pack"; for (let i = 0; i < n; i++) more.push(pick(i === 0 && !grown ? ["adult"] : null)); } // (a young one is never out without a grown one)
  else if (sp === "scuffinch" && grown) { kind = "pair"; more.push(pick(["adult"], wd.sex === "F" ? "M" : "F")); }
  else if (sp === "thrummet" && st === "adult" && !wd.asleep) { kind = "chorus"; const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) more.push(pick(["adult"])); }
  more = more.filter(Boolean).map(place).filter(Boolean);
  if (!more.length) return { lead: wd, more: [] };
  return { lead: { ...wd, group: wd.id, groupKind: kind }, more: more.map(m => ({ ...m, group: wd.id, groupKind: kind })) };
}
// A wild creature here: its level spreads around the zone's level (young ones lower, old ones higher)
export function wildAt(world, col, row, sp = null, ageFrac = null) {
  sp = sp || pickSpecies(world, col, row); if (!sp) return null;
  const d = distFromDoor(col, row), L = levelAt(world, col, row);
  // Every age comes in at the zone's level, give or take 10% (Dec 9: no lower level for the young,
  // since being young already makes them weaker)
  const lvAt = () => Math.max(1, Math.round(L * (0.9 + Math.random() * 0.2)));
  const wd = makeWild(sp, col, row, lvAt, d < 12, { areaLevel: L, ageFrac });
  // Outside its active time it's asleep (Dec 6): sneak up on it and it starts the battle drowsy
  return wd && !isPupa(wd) && !awakeTime(wd, sky("out").day) ? { ...wd, asleep: true } : wd;
}
export function distFromDoor(col, row) { const { door } = atlanta(); return Math.hypot(col - (door.c + 0.5), row - (door.r + 0.5)); }
export function releaseToWild(world, c, col, row, now = Date.now()) {
  const r = { ...c, air: null, perch: null, wild: true, released: true, col, row, homeCol: col, homeRow: row, zone: zoneKey(col, row), releasedAt: now, mood: null, state: null, targetId: null, path: null, dcol: 0, drow: 0, wanderTimer: 30, battleHp: null, maxHp: undefined, pupaCell: undefined };
  return foundPops({ ...world, released: [...(world.released || []).filter(o => o.id !== c.id), r] });
}
// It's gone from the wild (beaten, or caught again)
export function dropReleased(world, id) {
  if (!(world.released || []).some(r => r.id === id)) return world;
  return { ...world, released: world.released.filter(r => r.id !== id) };
}
// Beaten or caught: natives stay as they are, but one from a population you started is taken away
export function takeFromPop(world, col, row, sp, wild = null) {
  if (wild?.released) return world;
  const zk = zoneKey(col, row), n = world.intro?.[zk]?.[sp];
  if (n == null) return world;
  const left = n - 1, spp = { ...world.intro[zk] };
  if (left < GONE) delete spp[sp]; else spp[sp] = left;
  const intro = { ...world.intro, [zk]: spp }; if (!Object.keys(spp).length) delete intro[zk];
  return { ...world, intro };
}
export function newTrip(now = Date.now()) {
  const { door } = atlanta();
  return { player: { col: door.c + 0.5, row: door.r + 1.6, facing: "down", moveAnim: 0 }, wilds: [], rustles: [], bag: [], startedAt: now, lastTile: null };
}

// Ages and hunger for the creatures you're carrying, for time that passes outside
export const VINE_HUNGER = 0.25; // creatures you carry are held in a light hibernation: a quarter as hungry
// Creatures in the bag are sealed in their pods and fully asleep: no hunger, aging at half speed
export const BAG_AGING = 0.5;
// (endMs: when the span ends, for daylight; a long catch-up samples the sky every half hour)
export function ageCarried(c, ms, inBag = false, all = [], endMs = null, bask = null) {
  if (c.isEgg) {
    const e = incubateCarried(c, ms); if (e.incubation < 1) return e;
    return hatchEgg(e, all.filter(o => !o.isEgg).map(o => o.name), [e.motherId, e.fatherId].map(id => all.find(o => o.id === id)?.name));
  }
  // Statuses and stamina run on the same clock: half speed asleep in the bag, normal on the vine
  // A pupa that's carried is out of its cell: when set down it lies exposed
  const outOfCell = n => isPupa(n) ? { ...n, pupaCell: "exposed" } : n.pupaCell ? (({ pupaCell, ...r }) => r)(n) : n;
  if (inBag) { const age = c.age + ms * BAG_AGING; return outOfCell(restoreStamina(tickStatuses({ ...c, age, stageId: lifeStage({ age, maxAge: c.maxAge, species: c.species }).id }, ms, 0.5), ms, 0.5)); }
  const age = c.age + ms, st = lifeStage({ age, maxAge: c.maxAge, species: c.species });
  const rate = hungerRate(c) * VINE_HUNGER, empty = rate > 0 ? c.fullness / rate : Infinity;
  let fullness = Math.max(0, c.fullness - ms * rate);
  let starving = ms > empty ? (c.fullness > 0 ? ms - empty : (c.starving || 0) + ms) : 0;
  // Kudzoon feeds on sunlight even on the vine (Dec 5)
  if (dietOf(c).sun && !isPupa(c)) {
    fullness = c.fullness; starving = c.starving || 0;
    const SL = 30 * 60000;
    for (let done = 0; done < ms; done += SL) {
      const sl = Math.min(SL, ms - done), day = endMs == null ? sky("out").day : skyAt(endMs - ms + done + sl / 2).day;
      fullness += ((bask ? awayBaskGain(day, bask.shaded, bask.mult) : vineSunGain(day)) - rate) * sl; // (basking out there: a faster rate)
      if (fullness > 1) fullness = 1;
      if (fullness < 0) { starving += -fullness / Math.max(rate, 1e-12); fullness = 0; } else if (fullness > 0) starving = 0;
    }
  }
  const heal = c.hp < 1 && c.hp > 0.05 && canHeal(c); // vine heals fully in ~12 h (not while festering)
  return outOfCell(restoreStamina(tickStatuses({ ...c, age, stageId: st.id, fullness, starving, hp: heal ? Math.min(1, c.hp + ms / (12 * HOUR)) : c.hp }, ms, 1), ms, 1));
}

function randomCoverNear(map, col, row, rad) {
  for (let i = 0; i < 10; i++) {
    const c = Math.floor(col + (Math.random() * 2 - 1) * rad), r = Math.floor(row + (Math.random() * 2 - 1) * rad);
    if (Math.hypot(c + 0.5 - col, r + 0.5 - row) < 2.5) continue;
    if (isCover(map, c + 0.5, r + 0.5)) return { c, r };
  }
  return null;
}
function nearestCover(map, col, row, rad = 6) {
  let best = null, bd = Infinity;
  for (let r = Math.floor(row - rad); r <= row + rad; r++) for (let c = Math.floor(col - rad); c <= col + rad; c++) {
    if (!isCover(map, c + 0.5, r + 0.5)) continue;
    const d = Math.hypot(c + 0.5 - col, r + 0.5 - row); if (d < bd) { bd = d; best = { c, r }; }
  }
  return best;
}

// ─── One step outside ─────────────────────────────────────────────────────────
export function simulateOutside(state, tick, input, dtMs) {
  const w = atlanta(), map = w.tiles;
  let trip = state.trip, world = state.world;
  let floats = (state.floats || []).filter(f => tick - f.tick < (f.kind === "tail" ? 100 : 45)); // (a dropped tail wriggles a bit longer)
  const events = [];
  const carried = new Set([...(state.vine || []), ...(trip.bag || [])]);
  const player = movePlayer(trip.player, input, trip.wilds, map);
  const pc = player.col, pr = player.row;

  // Your creatures grow up and get hungry out here too
  const inBag = new Set(trip.bag || []);
  let pods = state.pods || [];
  const creatures = state.creatures.map(c => {
    if (!carried.has(c.id)) return c;
    let n = ageCarried(c, dtMs, inBag.has(c.id), state.creatures);
    // Hungry on the vine: it eats from the food packed in its pod
    if (!n.isEgg && !inBag.has(c.id) && n.fullness < 0.6) {
      const pod = pods.find(p => p.creatureId === c.id);
      if (pod && pod.food > 0) { n = { ...n, fullness: Math.min(1, n.fullness + 0.3), hp: n.hp > 0 ? Math.min(1, n.hp + 0.15) : n.hp, starving: 0 }; pods = pods.map(p => p === pod ? { ...p, food: p.food - 1 } : p); }
    }
    if (c.isEgg && !n.isEgg) { floats.push({ id: newId(), col: pc, row: pr - 0.6, text: `An egg hatched in your bag! Meet ${n.name}`, color: "#fde68a", tick }); return n; }
    if (!c.isEgg && n.stageId !== c.stageId) floats.push({ id: newId(), col: pc, row: pr - 0.6, text: `${c.name} is now ${aStage(lifeStage(n))}!`, color: "#fde68a", tick });
    return n;
  });

  // Rustling cover: something's hiding in there
  let rustles = trip.rustles.filter(x => x.until > tick);
  if (tick % 20 === 0 && rustles.length < MAX_RUSTLES && Math.random() < 0.55) {
    const spot = randomCoverNear(map, pc, pr, 9);
    if (spot && !rustles.some(x => x.c === spot.c && x.r === spot.r)) {
      const rel = pickReleased(world, spot.c + 0.5, spot.r + 0.5, id => trip.wilds.some(x => x.id === id) || rustles.some(x => x.wild?.id === id));
      const sp = rel ? rel.species : pickSpecies(world, spot.c + 0.5, spot.r + 0.5);
      if (sp) rustles.push({ c: spot.c, r: spot.r, species: sp, ...(rel ? { wild: { ...rel, mood: null, dcol: 0, drow: 0 } } : {}), until: tick + 160 + Math.floor(Math.random() * 160) });
    }
  }

  // Creatures out in the open
  let wilds = trip.wilds;
  if (tick % 60 === 0 && wilds.length < MAX_WILDS && Math.random() < 0.75) {
    const a = Math.random() * Math.PI * 2, d = 8 + Math.random() * 5;
    const c = pc + Math.cos(a) * d, r = pr + Math.sin(a) * d;
    if (isPassable(map, c, r) && !isCover(map, c, r) && distFromDoor(c, r) > 4) {
      const rel = pickReleased(world, c, r, id => wilds.some(x => x.id === id) || rustles.some(x => x.wild?.id === id));
      let wd = rel ? { ...rel, col: c, row: r, dcol: 0, drow: 0 } : wildAt(world, c, r);
      // Asleep (outside its active time): found in its shelter near there (part 3, Dec 7)
      if (wd?.asleep) { const sh = findShelter(wd, map, null, new Set(), 4); if (sh) { const sp = shelterPos(sh); wd = { ...wd, ...sp, shelter: sh, burrowed: sh.kind === "burrow" }; } }
      // Its family or group with it (part 8: a mother with young on her back, a pack, a pair, a chorus)
      if (wd && !rel) { const g = familyOf(world, wd, map); wd = g.lead; wilds = [...wilds, ...g.more]; }
      if (wd) wilds = [...wilds, { ...wd, mood: null, ...(isPupa(wd) ? { pupaCell: wildPupaCell(atlanta().tiles[Math.floor(r)]?.[Math.floor(c)]), dcol: 0, drow: 0 } : {}) }]; }
  }
  const leftBehind = [], birdClock = (state.clock || 0) + dtMs;
  const before = new Map(wilds.map(w => [w.id, w]));
  wilds = wilds.map(c => {
    if (c.mood === "stalk") return c; // closing in on your foraging creature (moved in forage.js)
    let { col, row, dcol, drow, wanderTimer, mood } = c;
    const dx = pc - col, dy = pr - row, d = Math.hypot(dx, dy);
    // A wild pupa lies still in its cell (buried ones you only find by stepping on them)
    if (c.pupaCell) { if (d < 0.55) events.push({ type: "encounter", wild: c, how: "found" }); return d > 18 ? null : c; }
    // Asleep in its rest time (Dec 6): it lies still until its time comes round. Moving within
    // 4 tiles of it you might wake it (likelier the closer you are; standing still makes no
    // sound); woken, it reacts to you by its temper. Reach it asleep and the battle starts with it drowsy.
    if (c.asleep) {
      if (awakeTime(c, sky("out").day)) c = { ...c, asleep: false, burrowed: false };
      else if (!c.burrowed && d < 4 && (input?.dx || input?.dy) && Math.random() < 0.06 * (1 - d / 4)) { // (deep in a burrow it doesn't hear you)
        c = { ...c, asleep: false, mood: null }; mood = null;
        floats.push({ id: newId(), col, row: row - 0.2, text: "!", color: "#fde68a", tick });
      } else return d > 18 ? (c.released && leftBehind.push({ id: c.id, col, row }), null) : { ...c, dcol: 0, drow: 0 };
    }
    const st = lifeStage(c);
    const spd = c.dna.speed * (SPECIES[c.species]?.base?.spd ?? 1) * 0.03 * (st.id === "baby" ? 0.6 : st.id === "adolescent" ? 0.85 : 1);
    // Birds: perching, roosting and flying, and how they take to the trees when you come near (birds.js)
    if (perchBird(c) || c.air || c.perch) {
      const b = wildBirdStep(c, { map, clock: birdClock, tick, day: sky("out").day, player: { col: pc, row: pr }, goal: null });
      if (b?.float) floats.push({ id: newId(), col, row: row - 0.2, text: b.float, color: b.float === "!" ? "#f87171" : "#e2e8f0", tick });
      if (b?.event) events.push({ type: "encounter", wild: { ...c, ...b.out, air: null, perch: null, mood: null }, how: "dive" });
      if (b?.handled) { const o = { ...c, ...b.out }; return Math.hypot(pc - o.col, pr - o.row) > 18 && !o.air ? (c.released && leftBehind.push({ id: c.id, col: o.col, row: o.row }), null) : o; }
      if (b) ({ mood = mood } = b.out);
    }
    // Close enough to notice you: each decides once, by its kind and temper (part 6, Dec 7: reactions.js)
    const night = sky("out").day < 0.5, ag = c.dna.aggression, x = {};
    const say = f => f && floats.push({ id: newId(), col, row: row - 0.2, text: f[0], color: f[1], tick });
    if (!mood && d < noticeRange(c, night)) { const r = firstReaction(c, d, tick, night, map); mood = r.mood; Object.assign(x, r.set || {}); say(r.float); }
    const until = x.reactUntil ?? c.reactUntil ?? 0, away = (k = 1) => { dcol = -dx / (d || 1) * spd * k; drow = -dy / (d || 1) * spd * k; };
    if (mood === "dead") { dcol = 0; drow = 0; if (tick > until) mood = "leave"; } // playing dead, then off it goes
    else if (mood === "pushups") { dcol = 0; drow = 0; if (tick > until) { mood = d < 4 ? (ag > 0.7 ? "charge" : "flee") : "wary"; say(mood === "charge" ? temperFloat("charge") : null); } }
    else if (mood === "leap") { dcol = 0; drow = 0; if (tick > until) mood = "flee"; } // straight up, then it runs
    else if (mood === "freeze") { dcol = 0; drow = 0; if (d < 2) { mood = byTemper(ag); say(temperFloat(mood)); } }
    else if (mood === "curious") { if (d < 2.5 || tick > until) { mood = byTemper(ag); say(temperFloat(mood)); dcol = 0; drow = 0; } else { dcol = dx / d * spd * 0.6; drow = dy / d * spd * 0.6; } }
    else if (mood === "leave") away(1);
    else if (mood === "backflip") { // backward to the water, fast, then gone
      const t = x.target || c.target, td = t ? Math.hypot(t.col - col, t.row - row) : 0;
      if (!t) mood = "flee";
      else if (td < 0.9) { floats.push({ id: newId(), col: t.col, row: t.row - 0.2, text: "splash", color: "#7dd3fc", tick }); return null; }
      else { dcol = (t.col - col) / td * spd * 2.2; drow = (t.row - row) / td * spd * 2.2; }
    }
    else if (mood === "prowl") { // stalking you at night: 6–8 tiles behind, then the charge
      if (tick > until || !night) { if (night) { mood = "charge"; x.startFx = [{ id: "stalk", turns: 5 }]; x.stalked = true; say(["!", "#f87171"]); } else mood = "flee"; }
      else if (d > 8) { dcol = dx / d * spd; drow = dy / d * spd; } else if (d < 6) away(0.8); else { dcol = dx / d * 0.0001; drow = dy / d * 0.0001; }
    }
    if (mood === "charge") { dcol = dx / d * spd * 1.4; drow = dy / d * spd * 1.4; if (d < 0.65) events.push({ type: "encounter", wild: { ...c, ...x, startFx: x.startFx || c.startFx }, how: (x.stalked || c.stalked) ? "stalk" : "charge" }); }
    else if (mood === "flee") {
      // A Flintback nearly caught drops its tail (left wriggling) and dashes off at double speed
      if (c.species === "flintback" && !c.tailDropped && d < 1.5) { x.tailDropped = true; x.fastUntil = tick + 80; floats.push({ id: newId(), kind: "tail", col, row, text: "", color: "#000", tick }); say(["tail drop!", "#fde68a"]); }
      away((x.fastUntil ?? c.fastUntil ?? 0) > tick ? 3 : 1.5);
    }
    else if (mood === "hide") {
      const cv = nearestCover(map, col, row);
      if (!cv) mood = "flee";
      else {
        const tx = cv.c + 0.5, ty = cv.r + 0.5, td = Math.hypot(tx - col, ty - row);
        if (td < 0.3) { rustles = [...rustles.filter(x => !(x.c === cv.c && x.r === cv.r)), { c: cv.c, r: cv.r, species: c.species, wild: { ...c, ...x }, until: tick + 400 }]; return null; }
        dcol = (tx - col) / td * spd * 1.3; drow = (ty - row) / td * spd * 1.3;
      }
    } else if (c.group != null && c.group !== c.id && before.get(c.group) && Math.hypot(before.get(c.group).col - col, before.get(c.group).row - row) > 2.2) {
      // Keeping up with its group (part 8): it heads back to the one it goes about with
      const L = before.get(c.group), ld = Math.hypot(L.col - col, L.row - row);
      dcol = (L.col - col) / ld * spd * 1.1; drow = (L.row - row) / ld * spd * 1.1; wanderTimer = 10;
    } else if (--wanderTimer <= 0) {
      // (decided Dec 2) It drifts toward the land its kind likes, and lingers once it's there
      const tier = b => landTier(c.species, b), bAt = (x, y) => w.biome[y]?.[x], hereT = tier(bAt(Math.floor(col), Math.floor(row)));
      const go = Math.random() < 0.6 ? wildLikedDir({ col, row }, bAt, tier, map) : null;
      if (go) { const d = Math.hypot(go.x - col, go.y - row) || 1; dcol = (go.x - col) / d * spd; drow = (go.y - row) / d * spd; wanderTimer = Math.min(140, d / spd); }
      else if (Math.random() < 0.4 + 0.4 * Math.min(1, hereT)) { dcol = 0; drow = 0; wanderTimer = 60 + Math.random() * 160; }
      else { const a = Math.random() * Math.PI * 2; dcol = Math.cos(a) * spd; drow = Math.sin(a) * spd; wanderTimer = 40 + Math.random() * 100; }
    }
    if (isPassable(map, col + dcol, row)) col += dcol; else { dcol = -dcol; wanderTimer = 0; }
    if (isPassable(map, col, row + drow)) row += drow; else { drow = -drow; wanderTimer = 0; }
    if (Math.hypot(pc - col, pr - row) > 18) { if (c.released) leftBehind.push({ id: c.id, col, row }); return null; } // wandered off (one you released stays out there)
    return { ...c, ...x, col, row, dcol, drow, wanderTimer, mood };
  }).filter(Boolean);
  // A group reacts together (part 8): when one of a Duskhowl pack charges, the rest of the pack's
  // grown ones charge too; when one of a group runs, the rest that haven't reacted yet run with it
  const groups = new Map();
  for (const w of wilds) if (w.group != null) (groups.get(w.group) || groups.set(w.group, []).get(w.group)).push(w);
  if (groups.size) {
    const set = new Map();
    for (const g of groups.values()) {
      if (g.length < 2) continue;
      const charge = g.some(w => w.mood === "charge" && w.groupKind === "pack"), run = g.some(w => w.mood === "flee" || w.mood === "leave");
      for (const w of g) {
        if (w.air || w.perch || w.asleep) continue;
        const grown = ["adult", "elder"].includes(lifeStage(w).id);
        if (charge && grown && w.mood !== "charge" && !["dead", "flee", "leave", "hide"].includes(w.mood)) set.set(w.id, { ...w, mood: "charge" });
        else if (run && !w.mood) set.set(w.id, { ...w, mood: "flee" });
      }
    }
    if (set.size) wilds = wilds.map(w => set.get(w.id) || w);
  }
  // (a released creature you walked away from stays where it was)
  if (leftBehind.length) world = { ...world, released: (world.released || []).map(r => { const lb = leftBehind.find(x => x.id === r.id); return lb ? { ...r, col: lb.col, row: lb.row } : r; }) };

  // Stepping into cover: into a rustle there's surely something; elsewhere, now and then
  const tileKey = Math.floor(pc) + "," + Math.floor(pr);
  if (tileKey !== trip.lastTile && events.length === 0) {
    const ru = rustles.find(x => x.c + "," + x.r === tileKey);
    if (ru) {
      const wd = ru.wild ? { ...ru.wild, col: pc + 0.6, row: pr } : wildAt(world, pc, pr, ru.species);
      rustles = rustles.filter(x => x !== ru);
      if (wd) events.push({ type: "encounter", wild: wd, how: "rustle" });
    } else if (isCover(map, pc, pr) && Math.random() < 0.025) {
      const wd = wildAt(world, pc, pr); if (wd) events.push({ type: "encounter", wild: wd, how: "surprise" });
    }
  }

  // Critters surface near you now and then; walk over one to scoop it into your critter jar
  const clockNow = (state.clock || 0) + dtMs;
  let surfaced = surfaceOutside(trip.surfaced, player, (c, r) => w.biome[r]?.[c], clockNow, dtMs);
  let jar = state.jar || {};
  const near = surfaced.find(s => Math.hypot(s.col - pc, s.row - pr) < 0.6);
  if (near) {
    if (jarCount(jar) < JAR_MAX) {
      jar = { ...jar, [near.kind]: (jar[near.kind] || 0) + 1 }; surfaced = surfaced.filter(s => s !== near);
      floats.push({ id: newId(), col: pc, row: pr - 0.7, text: `Scooped up a ${critterName(near.kind)} (jar ${jarCount(jar)}/${JAR_MAX})`, color: "#d9f99d", tick });
    } else if (!trip.jarFullAt || tick - trip.jarFullAt > 100) { floats.push({ id: newId(), col: pc, row: pr - 0.7, text: "Your critter jar is full", color: "#facc15", tick }); trip = { ...trip, jarFullAt: tick }; }
  }

  return {
    ...state, creatures, floats, pods, jar,
    trip: { ...trip, player, wilds, rustles, surfaced, lastTile: tileKey },
    events: [...(state.events || []).slice(-30), ...events.map(e => ({ ...e, tick }))],
    tick, clock: (state.clock || 0) + dtMs, world,
    _encounter: events[0] || null,
  };
}

// ─── Wild plants ──────────────────────────────────────────────────────────────
// Moss, cattail and marsh pods grow on the wet banks of creeks, springs and the
// river; forest, pine and stone pods grow in their own land. Their spots are fixed
// (same map every trip). Picking one takes it, and it grows back after a few days,
// the way the creature numbers recover. state.world.picked holds when each regrows.
// (Dec 28, Corban: wild plants came back too often) was food 2 days, pod 3 days
const WILD_REGROW_MS = { food: 4 * DAY, pod: 7 * DAY };
function h2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
let wildSpots = null;
export function wildPlantSpots() {
  if (wildSpots) return wildSpots;
  const w = atlanta(), out = [], WET = new Set(["creek", "water", "shoal", "spring"]);
  for (let r = 1; r < w.H - 1; r++) for (let c = 1; c < w.W - 1; c++) {
    const t = w.tiles[r][c], b = w.biome[r][c];
    // (Dec 26, Corban) algae in the water itself: open water or creek right next to dry land you can stand on
    if ((t === "water" || t === "creek") && distFromDoor(c + 0.5, r + 0.5) >= 4) {
      const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => { const n = w.tiles[r + dr]?.[c + dc]; return n && !WET.has(n) && isPassable(w.tiles, c + dc + 0.5, r + dr + 0.5); });
      if (shore && h2(c, r, 47) < 0.12) out.push({ key: c + "," + r, species: "algae", col: c + 0.5, row: r + 0.5, stage: 3, energy: 1, health: 1, wild: true, inWater: true });
      continue;
    }
    // (kudzu grows in its own thickets, so cover is fine there)
    if (!isPassable(w.tiles, c + 0.5, r + 0.5) || (isCover(w.tiles, c + 0.5, r + 0.5) && b !== "kudzu") || WET.has(t) || t === "door") continue;
    if (distFromDoor(c + 0.5, r + 0.5) < 4) continue;
    let bank = false;
    for (let dr = -1; dr <= 1 && !bank; dr++) for (let dc = -1; dc <= 1; dc++) if (WET.has(w.tiles[r + dr][c + dc])) { bank = true; break; }
    const h = h2(c, r, 41), z = h2(c, r, 43), size = z < 0.55 ? "small" : z < 0.85 ? "medium" : "large";
    let species = null;
    // (Dec 28, Corban: about a tenth as many pod plants as before)
    if (bank) species = h < 0.09 ? "bogmoss" : h < 0.15 ? "cattail" : h < 0.154 ? "pod" : h < 0.194 ? "algae" : null;
    else if (b === "forest") species = h < 0.0018 ? "pod" : h < 0.0188 ? "oak" : null;
    else if (b === "pine") species = h < 0.002 ? "pod" : h < 0.017 ? "pine" : null;
    else if (b === "clay") species = h < 0.002 ? "pod" : null;
    else if (b === "granite") species = h < 0.004 ? "pod" : null;
    else if (b === "meadow") species = h < 0.02 ? "wildflower" : null;
    else if (b === "kudzu") species = h < 0.045 ? "kudzu" : null;
    if (species) out.push({ key: c + "," + r, species, col: c + 0.5, row: r + 0.5, stage: 3, energy: 1, health: 1, wild: true });
  }
  wildSpots = out;
  return out;
}
// The wild plants standing right now (picked ones are gone until they regrow)
export function wildPlants(world, now = Date.now()) {
  const picked = world?.picked || {};
  return wildPlantSpots().filter(p => !(picked[p.key] > now));
}
export function nearWildPlant(state, now = Date.now()) {
  const p = state.trip.player;
  return wildPlants(state.world, now).map(pl => ({ pl, d: Math.hypot(pl.col - p.col, pl.row - p.row) })).filter(x => x.d < (x.pl.inWater ? 1.5 : 1.1)).sort((a, b) => a.d - b.d)[0]?.pl || null;   // (algae in the water: reached from the bank)
}
// Picking a wild plant: food plants give 2–3, pod plants 1–3 pods. It regrows in a few days.
export function pickWild(world, pl, speed = 1, now = Date.now()) {
  const pod = !!PLANT_SPECIES[pl.species]?.pod;
  // A tree stays put: you gather what's fallen under it (acorns, cones), and more falls in about a day (Nov 29)
  if (PLANT_SPECIES[pl.species]?.tree) {
    const n = 1 + (Math.random() < 0.4 ? 1 : 0);
    return { world: { ...world, gathered: { ...(world.gathered || {}), [pl.key]: now + DAY / speed } }, n, pod: false };
  }
  const n = pod ? 1 + Math.floor(Math.random() * 3) : PLANT_SPECIES[pl.species]?.tree ? 1 + (Math.random() < 0.3 ? 1 : 0) : 2 + (Math.random() < 0.5 ? 1 : 0);
  const until = now + WILD_REGROW_MS[pod ? "pod" : "food"] / speed;
  return { world: { ...world, picked: { ...(world.picked || {}), [pl.key]: until } }, n, pod };
}

// A resting spot you're standing at: your door, a spring, or a river shoal
export function spotAt(state) {
  const w = atlanta(), p = state.trip.player;
  if (Math.hypot(w.door.c + 0.5 - p.col, w.door.r + 0.5 - p.row) < 1.8) return "door";
  if (w.springs.some(s => Math.hypot(s.c + 0.5 - p.col, s.r + 0.5 - p.row) < 1.8)) return "spring";
  if (w.tiles[Math.floor(p.row)]?.[Math.floor(p.col)] === "shoal") return "shoal";
  return null;
}
// What Act would do here
export function outsideAct(state) {
  const p = state.trip.player;
  const fighting = foragersOf(state).find(f => f.fight && Math.hypot(f.fight.col - p.col, f.fight.row - p.row) < HELP_DIST);
  if (fighting) return { kind: "help", label: "Help!", id: fighting.id };
  const near = state.trip.wilds.filter(c => !c.air && !c.perch).map(c => ({ c, d: Math.hypot(c.col - p.col, c.row - p.row) })).filter(x => x.d < 1.6).sort((a, b) => a.d - b.d)[0];
  // Asleep in its burrow (part 3, Dec 7): out of reach, unless a creature on your vine knows Dig
  if (near?.c.burrowed && near.c.asleep) {
    const digger = (state.vine || []).map(id => state.creatures.find(c => c.id === id)).find(c => c && !c.isEgg && !c.fainted && ((c.learned || []).includes("dig") || (c.moves || []).some(m => m.id === "dig")));
    return digger ? { kind: "dig", label: `Dig it out (${digger.name})`, wild: near.c, digger: digger.id } : { kind: "burrow", label: "A burrow", wild: near.c };
  }
  if (near) return { kind: "battle", label: "Battle", wild: near.c };
  const pl = nearWildPlant(state);
  if (pl && PLANT_SPECIES[pl.species].tree && (state.world.gathered?.[pl.key] || 0) > Date.now()) return { kind: "none", label: pl.species === "pine" ? "No cones yet" : "No acorns yet" };
  if (pl) return { kind: "forage", label: PLANT_SPECIES[pl.species].pod ? "Pick pods" : { oak: "Gather acorns", pine: "Gather pine cones", wildflower: "Gather seeds", kudzu: "Take cuttings", algae: "Scoop algae" }[pl.species] || "Pick " + PLANT_SPECIES[pl.species].name.toLowerCase(), key: pl.key };
  const spot = spotAt(state);
  if (spot === "door") return { kind: "home", label: "Go home" };
  if (spot) return { kind: "rest", label: "Rest" };
  return null;
}
// Where you can move creatures between your vine and your bag
export function atSwapSpot(state) { return state.where !== "out" || !!spotAt(state); }
