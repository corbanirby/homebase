// ─── Acorns (Dec 30, Corban) ──────────────────────────────────────────────────
// Grown oaks drop acorns underneath them: the oaks growing on the land itself (a tree tile that isn't on
// sandy ground, where pines grow) and grown oaks you planted. Each oak's acorns are a meal (half a stomach)
// when it's covered, and fill back up over two days. Scuffinch, Possumbra and Ramtarug eat them; Duskhowl
// only in lean times. How many are left under each oak is saved with the game (state.acorns), like sap.
const H = 3600000;
export const ACORN_HOURS = 48, ACORN_FOOD = 0.5;
const LEFT = new Map();   // "col,row" or "p<plant id>" -> { e, at }
let loaded = false;
export function loadAcorns(saved) { if (loaded) return; loaded = true; for (const [k, v] of Object.entries(saved || {})) if (v && v.e < 1) LEFT.set(k, v); }
export function savedAcorns(now = Date.now()) {
  const out = {};
  for (const [k, v] of LEFT) { const e = Math.min(1, v.e + (now - v.at) / (ACORN_HOURS * H)); if (e < 0.999) out[k] = { e: +e.toFixed(3), at: now }; }
  return out;
}
const isOakCell = cell => cell && !cell.water && !cell.edge && !cell.mother && !cell.landDoor && cell.veg >= 3 && cell.wet < 0.72 && cell.soil !== "sandy" && !(cell.soil === "rocky" && cell.veg <= 1);
const fill = (key, now) => { const s = LEFT.get(key); return s ? Math.min(1, s.e + (now - s.at) / (ACORN_HOURS * H)) : 1; };

// The acorns under each oak, as food entries (like plants)
export function acornPlants(land, plants = [], now = Date.now()) {
  const out = [];
  land?.cells?.forEach((row, r) => row.forEach((cell, c) => {
    if (!isOakCell(cell)) return;
    const key = c + "," + r;
    out.push({ id: "ac:" + key, key, _acorns: true, species: "acorns", food: ACORN_FOOD, stage: 3, energy: fill(key, now), col: c + 0.5, row: r + 1.4 });   // (on the ground under the tree)
  }));
  for (const p of plants) if (p.species === "oak" && p.stage === 3 && !p.dead) {
    const key = "p" + p.id;
    out.push({ id: "ac:" + key, key, _acorns: true, species: "acorns", food: ACORN_FOOD, stage: 3, energy: fill(key, now), col: p.col + 0.3, row: p.row + 0.6 });
  }
  return out;
}
// After eating: remember how many acorns are left under each oak
export function keepAcorns(plants, now = Date.now()) {
  for (const p of plants) if (p._acorns && p.energy < 0.999) LEFT.set(p.key, { e: p.energy, at: now });
}
