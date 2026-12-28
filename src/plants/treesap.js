// (Dec 28, Corban) Thrummet drink sap from any grown tree in the homebase, not only the oaks and pines
// you planted: the trees that grow up on the land itself (a tree tile) count too. Pine on sandy ground,
// oak elsewhere. Each tree's sap refills over a day, like a planted tree's. How much is left in each
// is kept while the game runs (a reload starts them full).
import { PLANT_SPECIES } from "./plants.js";
const H = 3600000;
const SAP = new Map();   // "col,row" -> { e, at }

const isTreeCell = cell => cell && !cell.water && !cell.edge && !cell.mother && !cell.landDoor && cell.veg >= 3 && cell.wet < 0.72 && !(cell.soil === "rocky" && cell.veg <= 1);

// The land's trees as food entries (like plants), for creatures that drink sap
export function treeSapPlants(land, now = Date.now()) {
  const out = [];
  if (!land?.cells) return out;
  land.cells.forEach((row, r) => row.forEach((cell, c) => {
    if (!isTreeCell(cell)) return;
    const key = c + "," + r, species = cell.soil === "sandy" ? "pine" : "oak";
    const s = SAP.get(key), refill = (PLANT_SPECIES[species]?.sapHours || 24) * H;
    const energy = s ? Math.min(1, s.e + (now - s.at) / refill) : 1;
    out.push({ id: "ts:" + key, key, _treeSap: true, species, stage: 3, energy, col: c + 0.5, row: r + 1.15 });   // (drunk from just below the trunk)
  }));
  return out;
}
// After eating: remember how much sap each land tree has left
export function keepTreeSap(plants, now = Date.now()) {
  for (const p of plants) if (p._treeSap) { const s = SAP.get(p.key); if (!s || Math.abs(s.e - p.energy) > 1e-6 || p.energy < 1) SAP.set(p.key, { e: p.energy, at: now }); }
}
