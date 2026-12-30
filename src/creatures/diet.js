// ─── Diets (Behavior stage, part 4; decided Nov 22–23) ───────────────────────
// What each species eats, by life stage. Food comes in kinds:
//   graze  – plants it eats down (the leafy top; the plant regrows from its roots)
//   sap    – drinks from grown trees without hurting them (each tree's sap refills)
//   nectar – sips from grown wildflowers (each patch's nectar refills)
//   critters – kinds of critter it forages (10 make a meal)
//   remains – scavenges remains
//   sun    – Kudzoon: doesn't eat; fills up basking on open, sunny ground with decent soil
// Lean times (Dec 30, Corban): below 35% full (hunters below 10%) a creature looks for its own food and
// for what its real animal eats when food is short (LEAN below), whichever it finds nearest. Lean food is
// worth full value but only fills it to 35%: alive, still hungry, and under the 40% it needs to breed.
// Some can't switch at all and starve without their own food.
// Hand-feeding only works with food it eats (plants it grazes, or critters from the jar).
import { SPECIES, lifeStage } from "./species.jsx";

const D = {
  ramtarug:     { graze: ["bogmoss", "cattail", "kudzu", "wildflower", "acorns"], browse: ["kudzoon"] },   // (Dec 30: and acorns)   // (Dec 21: browses Kudzoon's leaves, kudzoon.js)
  kudzoon:      { sun: true },
  thrummet:     { sap: ["oak", "pine"] },                         // nymphs drink from the roots, adults from the trunk
  scuffinch:    { critters: ["worm", "beetle", "cricket", "grub"], graze: ["wildflower", "acorns"] }, // and seeds; thrashers crack acorns (Dec 30)
  flintback:    { critters: ["beetle", "cricket", "ant"] },
  shoalclaw:    { graze: ["algae"], critters: ["snail"], remains: true },
  glimmerwick:  { nectar: ["wildflower"], baby: { critters: ["snail", "worm"] } }, // larvae hunt snails and earthworms (Dec 28); adults sip nectar
  possumbra:    { graze: ["bogmoss", "cattail", "kudzu", "wildflower", "acorns"], critters: ["worm", "beetle", "snail", "grub"], remains: true },
  clattershell: { critters: ["worm", "grub", "ant"], graze: ["cattail"] },  // and roots
  duskhowl:     { remains: true, hunts: true },                  // hunting comes in part 5
};
// (Dec 28) Which species eat a kind of critter (larvae marked), for the Critters list
export function critterEaters(k) {
  const out = [];
  for (const [id, d] of Object.entries(D)) {
    if ((d.critters || []).includes(k)) out.push(SPECIES[id]?.name || id);
    else for (const st of ["baby", "adolescent"]) if ((d[st]?.critters || []).includes(k)) { out.push((SPECIES[id]?.name || id) + " young"); break; }
  }
  return out;
}
// What each species falls back on in lean times (Dec 30, Corban), from its real animal. Species not listed
// (Ramtarug and Possumbra already eat nearly everything; Thrummet, Glimmerwick and Kudzoon can't switch)
// have nothing to fall back on.
const LEAN = {
  scuffinch:    { graze: ["cattail"], critters: ["snail"] },            // thrashers: seeds and snails when bugs are short
  flintback:    { critters: ["snail", "worm"] },                        // a lizard never eats plants
  clattershell: { critters: ["cricket", "snail"] },                     // armadillos eat almost any small invertebrate
  duskhowl:     { critters: ["cricket", "grub"], graze: ["wildflower", "acorns"] },   // coyotes eat insects, fruit and nuts when hunting is poor
  shoalclaw:    { graze: ["bogmoss", "cattail"] },                      // crayfish eat water plants
};
export const SCROUNGE_YIELD = 1;        // what lean food is worth (Dec 30, Corban: full value; the 50% limit is what makes it lean)
export const LEAN_CAP = 0.35;           // lean food only fills it this far (Dec 30, Corban: below the 40% breeding line)
export const LEAN_MS = 24 * 3600000;    // it can't breed for a day after living on lean food
// Its lean-times diet, as a diet (only what it doesn't already eat), or null if it has none
export function leanDietOf(c) {
  const l = LEAN[c.species]; if (!l) return null;
  const own = dietOf(c);
  const graze = (l.graze || []).filter(s => !own.graze.includes(s)), critters = (l.critters || []).filter(k => !own.critters.includes(k));
  if (!graze.length && !critters.length) return null;
  return { graze, sap: [], nectar: [], critters, remains: false, sun: false, hunts: false, browse: [] };
}
// (Dec 30, Corban) Below 35% it looks for its own food and lean food alike (whichever is nearest); above
// that it keeps looking only for its own. Hunters only below 10% (hunger is what sends them hunting).
export const goesLean = (c, fullness = c.fullness) => fullness < LEAN_CAP && (!dietOf(c).hunts || fullness < 0.1);
// Its own diet and its lean one together, for searching when it's that hungry
export function withLean(own, lean) {
  if (!lean) return own;
  return { ...own, graze: [...own.graze, ...lean.graze], critters: [...own.critters, ...lean.critters] };
}

export function dietOf(c) {
  const d = D[c.species] || { graze: SPECIES[c.species]?.eats || SCROUNGE };
  const st = lifeStage(c).id;
  const over = d[st];
  const base = over ? { ...d, ...over, graze: over.graze ?? [], sap: over.sap ?? [], nectar: over.nectar ?? [] } : d;
  return { graze: base.graze || [], sap: base.sap || [], nectar: base.nectar || [], critters: base.critters || [], remains: !!base.remains, sun: !!base.sun, hunts: !!base.hunts, browse: base.browse || [] };
}
const WORD = { bogmoss: "moss", cattail: "cattail", kudzu: "kudzu", wildflower: "wildflowers", algae: "algae", acorns: "acorns",
  worm: "earthworms", beetle: "leaf beetles", snail: "snails", cricket: "crickets", grub: "grubs", ant: "ants" };
// (Dec 30) its lean-times food, in words for the card (or null)
export function leanWords(c) { const l = leanDietOf(c); return l ? [...l.graze, ...l.critters].map(k => WORD[k] || k).join(", ") : null; }
// In words, for the card
export function dietWords(c) {
  const d = dietOf(c), out = [];
  if (d.sun) out.push("sun and soil");
  if (d.graze.length) out.push(d.graze.map(k => WORD[k] || k).join(", "));
  if (d.browse.length) out.push("Kudzoon leaves");
  if (d.sap.length) out.push("tree sap");
  if (d.nectar.length) out.push("flower nectar");
  if (d.critters.length) out.push(d.critters.map(k => ({ worm: "earthworms", beetle: "leaf beetles", snail: "snails", cricket: "crickets", grub: "grubs", ant: "ants" }[k])).join(", "));
  if (d.remains) out.push("remains");
  if (d.hunts) out.push("other creatures");
  return out.join("; ");
}
// The food items (gathered plants) it eats, for hand-feeding: only plants it grazes.
// (Sap, nectar, sun and prey can't be carried; insect-eaters are fed from the critter jar.)
export const itemFoods = c => dietOf(c).graze;
