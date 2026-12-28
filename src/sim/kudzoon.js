// ─── Kudzoon's checks: browsing and leaf beetles (stage 15, decided Dec 20 with Corban) ──────────
// Kudzoon feeds on the sun, so nothing competes with it for food. What keeps it in check, as with
// real kudzu, is being eaten without being killed outright:
//  - Ramtarug (the ram: goats and sheep are what clear real kudzu) browse its leaves when hungry,
//    taking fullness from it.
//  - Leaf beetles live on it (c.beetles): each drains a little fullness an hour; they breed on a
//    well-fed Kudzoon and hop to neighbours within 3 tiles, so packed Kudzoon carry many and a lone
//    one few; on a starving Kudzoon they die back. New ones come up from leaf beetle colonies in
//    the soil nearby (and now and then from nowhere in particular).
//  - Insect-eaters that eat leaf beetles pick them off a Kudzoon when hungry.
//  - Kudzoon lashes back (Dec 22, Corban): the first time a Ramtarug browses it, they tussle (to half
//    health, like a food fight, and paid like one: two wins' experience to the winner, one to the loser). If the Kudzoon wins, the Ramtarug
//    backs off hurt and never browses that one again; if not, it may browse it from then on.
//  - Browsing and beetles can kill a Kudzoon whose hunger runs all the way out (the usual hunger death).
// One step for home and away alike (hourly rates), so the simulator sees the same thing.
import { CRITTER_CAP } from "./critters.js";
import { dietOf } from "../creatures/diet.js";
import { lifeStage } from "../creatures/species.jsx";
import { PER_CRITTER } from "./critters.js";
import { scuffle } from "./scuffle.js";
import { addXp } from "../creatures/leveling.js";
import { levelUpMoves } from "../battle/moves.js";

const H = 3600000;
export const BEETLE_CAP = 40;             // most one Kudzoon can carry
export const BEETLE_DRAIN = 0.0008;       // fullness each beetle takes an hour (Dec 21: was 0.0025, which starved them; now 10 beetles take about a third of a sunny Kudzoon's gain, a full 40 more than all of it)
const BREED = 0.12, SPREAD = 0.08, DIEBACK = 0.25, BROWSE = 0.03, SHED_OVER = 30, SHED = 0.3;   // (Dec 21: browsing was 0.2, which let a herd strip them bare)

const grownKudzoon = c => c.species === "kudzoon" && !c.isEgg && !c.diedOf;
const d2 = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);

// Returns { creatures, floats: [text...] }. `critters`: soil colonies by "c,r".
export function kudzoonStep(creatures, critters, ms, rng = Math.random) {
  const kz = creatures.filter(grownKudzoon);
  if (!kz.length) return { creatures, notes: [], critters };
  let soilCols = critters || {}; const touched = new Set();
  const soilAdd = (key, n) => { if (!touched.has(key)) { soilCols = { ...soilCols, [key]: { ...(soilCols[key] || {}) } }; touched.add(key); } const col = soilCols[key]; col.beetle = Math.max(0, Math.min(CRITTER_CAP, (col.beetle || 0) + n)); if (col.beetle < 0.5) delete col.beetle; if (!Object.keys(col).length) delete soilCols[key]; };
  const hrs = ms / H, notes = [];
  const ch = new Map(kz.map(k => [k.id, { ...k, beetles: k.beetles || 0 }]));
  const cur = k => ch.get(k.id);
  // Beetles arrive, breed, drain, die back
  for (const k0 of kz) {
    const k = cur(k0);
    // (Dec 28, Corban) Arriving: beetles climb on from the ground on its tile and the 8 round it, and leave
    // those colonies; with no leaf beetles nearby, none arrive. (Before, they appeared from nowhere.)
    const keys = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) keys.push((Math.floor(k.col) + dc) + "," + (Math.floor(k.row) + dr));
    const soil = keys.reduce((t, key) => t + (soilCols[key]?.beetle || 0), 0);
    if (soil >= 1 && rng() < Math.min(1, hrs * soil * 0.01)) {
      let n = Math.min(soil > 5 ? 2 : 1, Math.floor(soil));
      for (const key of [...keys].sort((a, b) => (soilCols[b]?.beetle || 0) - (soilCols[a]?.beetle || 0))) { if (n <= 0) break; const have = Math.floor(soilCols[key]?.beetle || 0), t = Math.min(n, have); if (t > 0) { soilAdd(key, -t); k.beetles += t; n -= t; } }
    }
    // Crowded (over 30): some drop back into the ground round it, a few an hour, whole beetles
    if (k.beetles > SHED_OVER) {
      const exp = (k.beetles - SHED_OVER) * SHED * hrs; let n = Math.floor(exp) + (rng() < exp % 1 ? 1 : 0);
      n = Math.min(n, Math.floor(k.beetles - SHED_OVER));
      for (let i = 0; i < n; i++) { soilAdd(keys[Math.floor(rng() * keys.length)], 1); k.beetles -= 1; }
    }
    if (k.beetles > 0) {
      if ((k.fullness ?? 1) > 0.15) k.beetles += k.beetles * BREED * hrs * (1 - k.beetles / BEETLE_CAP);
      else k.beetles -= k.beetles * DIEBACK * hrs;
      k.fullness = Math.max(0, (k.fullness ?? 1) - k.beetles * BEETLE_DRAIN * hrs);
    }
  }
  // Hopping to neighbours: the more Kudzoon close by, the more spread
  for (const k0 of kz) {
    const k = cur(k0); if (k.beetles < 4) continue;
    const near = kz.filter(o => o.id !== k.id && d2(o, k) < 3);
    for (const o0 of near) { const o = cur(o0), move = k.beetles * SPREAD * hrs / near.length * Math.min(3, near.length); k.beetles -= move; o.beetles += move; }
  }
  // Grazers and insect-eaters
  let list = creatures.map(c => ch.get(c.id) || { ...c });
  for (const c of list) {
    if (c.isEgg || c.diedOf || c.riding != null || (c.fullness ?? 1) > 0.5 || c.asleep) continue;
    const d = dietOf(c), st = lifeStage(c).id;
    if (st === "baby" && c.species !== "scuffinch") continue;
    if (d.browse?.includes("kudzoon")) {
      // a nibble here and there: it leaves a Kudzoon under 40% full alone, unless it's starving itself
      const floor = (c.fullness ?? 0) < 0.15 ? 0.1 : 0.4;
      const k = kz.map(cur).filter(o => (o.fullness ?? 0) > floor && d2(o, c) < 8 && !(c.beatenBy || []).includes(o.id)).sort((a, b) => d2(a, c) - d2(b, c))[0];
      if (k && !(c.browseOk || []).includes(k.id)) {
        // it lashes back
        const r = scuffle(k, c, { giveUpAt: 0.5, maxRounds: 20 });
        const xp = (who, n) => { const g = addXp(who, Math.max(1, Math.round(n))), up = levelUpMoves(who, g.level); return { xp: g.xp, level: g.level, moves: up.moves, learned: up.learned }; };
        Object.assign(k, { hp: Math.max(0.05, Math.min(k.hp ?? 1, r.aHp)) }, xp(k, r.aXp * (r.winner === "a" ? 2 : 1)));
        Object.assign(c, { hp: Math.max(0.05, Math.min(c.hp ?? 1, r.bHp)) }, xp(c, r.bXp * (r.winner === "a" ? 1 : 2)));
        if (r.winner === "a") { c.beatenBy = [...(c.beatenBy || []), k.id]; notes.push({ text: `${k.name} lashes ${c.name} with its vines and drives it off`, at: k }); continue; }
        c.browseOk = [...(c.browseOk || []), k.id];
        notes.push({ text: `${c.name} shrugs off ${k.name}'s vines and starts browsing`, at: k });
      }
      if (k) {
        const take = Math.min(BROWSE * hrs * 2, (k.fullness ?? 0) - floor, 0.98 - (c.fullness ?? 0));
        if (take > 0) { k.fullness -= take; c.fullness = (c.fullness ?? 0) + take; c.browsedAt = k.id; if (rng() < 0.2 * Math.min(1, hrs * 4)) notes.push({ text: `${c.name} browses on ${k.name}'s leaves`, at: k }); }
      }
    }
    if (d.critters.includes("beetle")) {
      const k = kz.map(cur).filter(o => o.beetles >= 3 && d2(o, c) < 8).sort((a, b) => d2(a, c) - d2(b, c))[0];
      if (k) {
        const n = Math.min(k.beetles, 10 * Math.min(1, hrs * 2), (0.98 - (c.fullness ?? 0)) / PER_CRITTER);
        if (n > 0) { k.beetles -= n; c.fullness = (c.fullness ?? 0) + n * PER_CRITTER; if (rng() < 0.2 * Math.min(1, hrs * 4)) notes.push({ text: `${c.name} picks leaf beetles off ${k.name}`, at: k }); }
      }
    }
  }
  for (const k of ch.values()) { k.beetles = Math.max(0, Math.min(BEETLE_CAP, k.beetles)); if (k.beetles < 0.05) k.beetles = 0; }
  return { creatures: list, notes, critters: soilCols };
}

// Picking them off with Act: up to `room` go into the jar
export function pickBeetles(creatures, id, room) {
  const k = creatures.find(c => c.id === id);
  const n = Math.min(Math.floor(k?.beetles || 0), room);
  if (!k || n < 1) return { creatures, n: 0 };
  return { creatures: creatures.map(c => c.id === id ? { ...c, beetles: c.beetles - n } : c), n };
}
