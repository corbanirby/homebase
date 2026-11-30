// ─── Glimmerwick pupae (decided Nov 30) ───────────────────────────────────────
// Like a real firefly pupa it lies on its back in a little soil cell, where the glowworm was,
// and doesn't move or eat until it hatches. Where it is decides how hidden it is:
//   "buried"  soft ground (most soil): hidden underground
//   "litter"  soft ground under leaf litter (thick plants, pine needles, kudzu): hidden, but shallow
//   "dome"    hard ground (rock, clay, granite, the water's edge): a mud dome on the surface
//   "exposed" taken out of its cell (carried, caught, taken on a trip): a pupa can't dig,
//             so it lies on the surface wherever it's set down until it hatches
// Buried ones show only as a faint glow. Any bug-eater can eat a dome or exposed pupa;
// buried ones only diggers: Clattershell and Possumbra anywhere, Scuffinch only under litter.
import { SPECIES, isPupa } from "../creatures/species.jsx";
import { dietOf } from "../creatures/diet.js";

const HARD_SOILS = ["rocky", "mineral"];
// The pupa's cell where it is at home
export function pupaCellAt(land, c) {
  const cell = land?.cells[Math.floor(c.row)]?.[Math.floor(c.col)];
  if (!cell) return "exposed";
  if (cell.water || HARD_SOILS.includes(cell.soil)) return "dome";
  return (cell.veg || 0) >= 3 ? "litter" : "buried";
}
// …and out in Atlanta, by the tile
const HARD_TILES = ["clay", "granite", "shoal", "creek", "water", "edge", "road"];
const LITTER_TILES = ["needles", "kudzu"];
export function wildPupaCell(tile) {
  if (HARD_TILES.includes(tile)) return "dome";
  return LITTER_TILES.includes(tile) ? "litter" : "buried";
}
export const hiddenPupa = c => isPupa(c) && (c.pupaCell === "buried" || c.pupaCell === "litter");

// Insect-eaters (by what critters they eat) can eat a pupa they can reach
const INSECTS = ["beetle", "cricket", "grub", "ant"];
export const eatsBugs = c => !c.isEgg && !isPupa(c) && dietOf(c).critters.some(k => INSECTS.includes(k));
export function canReachPupa(hunter, p) {
  if (!isPupa(p) || hunter.species === p.species || !eatsBugs(hunter)) return false;
  const cell = p.pupaCell || "exposed";
  if (cell === "dome" || cell === "exposed") return true;
  if (hunter.species === "clattershell" || hunter.species === "possumbra") return true;   // diggers
  return cell === "litter" && hunter.species === "scuffinch";                             // scratches through leaf litter
}
export const PUPA_SPECIES = Object.keys(SPECIES).filter(k => SPECIES[k].pupa);
