// ─── Territory (stage 15, decided Dec 20–21 with Corban) ─────────────────────────
// Four species hold ground, like the real animals: Flintback a sunning rock (about 4 tiles round it;
// males hold it, females share a male's), Scuffinch a patch for each pair (about 5 tiles), Shoalclaw a
// burrow at the water's edge (about 2 tiles), and Duskhowl one range for the whole pack (one pack per
// homebase: only its leading pair breeds). Stronger ones claim first. Without a territory they can't
// settle to breed, which is what limits their numbers (in place of the general crowding rule), and
// holders chase rivals of their own kind off their ground, which spreads them over the land.
import { lifeStage } from "../creatures/species.jsx";

export const TERRITORY = {
  flintback: { r: 4, what: "a sunning rock", holders: "M" },
  scuffinch: { r: 5, what: "a patch for a pair", holders: "M" },
  shoalclaw: { r: 2, what: "a burrow at the water's edge", holders: "any" },
  duskhowl:  { what: "the pack's range", pack: true },
};
export const isTerritorial = c => !!TERRITORY[c.species];
const grown = c => !c.isEgg && ["adult", "elder"].includes(lifeStage(c).id);

const cellAt = (land, col, row) => land?.cells?.[Math.floor(row)]?.[Math.floor(col)];
const isRock = cell => cell && !cell.water && (cell.soil === "rocky" || cell.soil === "mineral");
const isShore = (land, c, r) => { const cell = land?.cells?.[r]?.[c]; if (!cell || cell.water) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => land.cells[r + dr]?.[c + dc]?.water); };
// The nearest spot within 3 tiles that suits it (a rock, a bit of shore), or where it stands
function centreFor(c, land, need) {
  if (!need) return { col: c.col, row: c.row };
  let best = null, bd = 99;
  const c0 = Math.floor(c.col), r0 = Math.floor(c.row);
  for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
    const cc = c0 + dc, rr = r0 + dr, cell = land?.cells?.[rr]?.[cc];
    if (!cell) continue;
    const ok = need === "rock" ? isRock(cell) : isShore(land, cc, rr);
    const d = Math.hypot(dc, dr); if (ok && d < bd) { bd = d; best = { col: cc + 0.5, row: rr + 0.5 }; }
  }
  return best;
}

// Works out who holds ground (sets c.terr on each territorial creature in `list`, a list of copies)
export function assignTerritories(list, land) {
  const bySp = {};
  for (const c of list) if (isTerritorial(c)) (bySp[c.species] = bySp[c.species] || []).push(c);
  for (const [sp, cs] of Object.entries(bySp)) {
    const T = TERRITORY[sp];
    for (const c of cs) c.terr = null;
    if (T.pack) {
      // the leading pair: the strongest paired grown female and her mate
      const f = cs.filter(c => grown(c) && c.sex === "F" && c.mateId != null).sort((a, b) => (b.level || 1) - (a.level || 1))[0];
      if (f) { f.terr = { col: f.col, row: f.row, lead: true }; const m = cs.find(c => c.id === f.mateId); if (m) m.terr = { col: m.col, row: m.row, lead: true }; }
      continue;
    }
    const held = [];
    const claimants = cs.filter(c => grown(c) && (T.holders === "any" || c.sex === T.holders)).sort((a, b) => (b.level || 1) - (a.level || 1));
    for (const c of claimants) {
      const at = centreFor(c, land, T.what.includes("rock") ? "rock" : T.what.includes("burrow") ? "shore" : null);
      if (!at) continue;
      if (held.some(h => Math.hypot(h.col - at.col, h.row - at.row) < T.r * (T.holders === "any" ? 1 : 1.6))) continue;
      c.terr = { col: at.col, row: at.row }; held.push(at);
    }
    // Females share their mate's (Flintback, Scuffinch)
    if (T.holders === "M") for (const c of cs) if (c.sex === "F" && grown(c)) { const m = cs.find(o => o.id === c.mateId && o.terr); if (m) c.terr = { ...m.terr }; }
  }
}

// May this pair breed? (non-territorial species always may)
export function territoryOk(f, m) {
  if (!isTerritorial(f)) return true;
  if (TERRITORY[f.species].pack) return !!(f.terr?.lead && m?.terr?.lead);
  return !!f.terr && (TERRITORY[f.species].holders === "any" || !!m?.terr);
}

// A rival of its own kind on someone else's ground moves off it (for the movement step)
export function chasedGoal(c, all) {
  const T = TERRITORY[c.species];
  if (!T || T.pack || !grown(c)) return null;
  for (const o of all) {
    if (o.id === c.id || o.species !== c.species || !o.terr || o.id === c.mateId) continue;
    if (c.terr && Math.hypot(c.terr.col - o.terr.col, c.terr.row - o.terr.row) < 0.5) continue;   // the same ground (a pair)
    if (T.holders === "M" && c.sex !== "M") continue;   // only rival males get chased
    const d = Math.hypot(c.col - o.terr.col, c.row - o.terr.row);
    if (d < T.r) { const a = Math.atan2(c.row - o.terr.row, c.col - o.terr.col) || Math.random() * 6.28; return { col: o.terr.col + Math.cos(a) * (T.r + 1.5), row: o.terr.row + Math.sin(a) * (T.r + 1.5), why: "chased", far: true, by: o.id }; }
  }
  return null;
}

// For its card
export function territoryWords(c) {
  const T = TERRITORY[c.species];
  if (!T || !grown(c)) return null;
  if (T.pack) return c.terr?.lead ? "Leads the pack: the pair that raises the young" : "In the pack: only the leading pair breeds";
  if (c.terr) return `Holds ${T.what}`;
  return T.holders === "M" && c.sex === "F" ? `Shares her mate's ground once she has one` : `No ground of its own yet: it can't settle to breed`;
}
