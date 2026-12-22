import { PLAYER_SPEED, PATH_SPEED_BONUS } from "../config.js";
import { isPassable, isWalkable, isFast, isSlow, tileAt } from "../world/tiles.js";
import { SPECIES, lifeStage } from "../creatures/species.jsx";

// How far its body reaches from where it stands, in tiles (the same size it's drawn at)
export const bodyRadius = c => 50 * (c.dna?.size ?? 1) * (lifeStage(c).scale || 1) * (SPECIES[c.species]?.sizeMul || 1) / 32 * 0.38;
const DIR8 = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
// Player movement (each axis separately, so you slide along water and trees)
// (opts, Dec 17: the grown land passes its own walk/slow checks and size, since it has no tile map)
export function movePlayer(player, input, creatures, map, opts = null) {
  let { col: pc, row: pr, facing, moveAnim } = player;
  const { dx: idx, dy: idy } = input;
  // Soft collision: pushing through a creature slows you a little but never blocks you
  const pushing = creatures.some(c => !c.dead && !c.isEgg && !c.air && !c.perch && c.riding == null && Math.hypot(c.col - pc, c.row - pr) < 0.55);
  const walk = opts?.walk || ((c, r) => isWalkable(map, c, r)), slow = opts?.slow || ((c, r) => isSlow(map, c, r)), fast = opts ? () => false : (c, r) => isFast(map, c, r);
  const spd = PLAYER_SPEED * (fast(pc, pr + 0.25) ? PATH_SPEED_BONUS : 1) * (slow(pc, pr + 0.25) ? 0.6 : 1) * (pushing ? 0.7 : 1);
  const COLS = opts?.cols ?? map[0].length, ROWS = opts?.rows ?? map.length;
  const nc = Math.max(0.3, Math.min(COLS - 0.3, pc + idx * spd));
  if (walk(nc, pr + 0.25)) pc = nc;
  const nr = Math.max(0.3, Math.min(ROWS - 0.1, pr + idy * spd));
  if (walk(pc, nr + 0.25)) pr = nr;
  if (Math.abs(idx) > Math.abs(idy)) facing = idx < 0 ? "left" : "right";
  else if (idy !== 0) facing = idy < 0 ? "up" : "down";
  const moving = idx !== 0 || idy !== 0;
  // Which of 8 ways the sprite faces (Dec 8: the player sprite has 8 directions)
  let dir8 = player.dir8 || "south";
  if (moving) dir8 = DIR8[((Math.round(Math.atan2(idy, idx) / (Math.PI / 4)) % 8) + 8) % 8];
  moveAnim = moving ? (moveAnim + 0.25) % (Math.PI * 2) : 0;
  return { ...player, col: pc, row: pr, facing, dir8, moveAnim };
}

// Soft collision: creatures step aside from you (shy ones more) and keep a little space from each other
export function softCollide(creatures, player, map) {
  const { col: pc, row: pr } = player;
  const crowd = creatures.map(c => {
    if (c.dead || c.isEgg || c.pupaCell || c.air || c.perch || c.riding != null) return c; // eggs and pupae stay where they are (and birds in the air or up a tree)
    let { col, row } = c;
    const dx = col - pc, dy = row - pr, d = Math.hypot(dx, dy);
    if (d < 0.7 && d > 0.0001) {
      const shove = (0.7 - d) * (0.25 + (1 - (c.dna.aggression ?? 0.5)) * 0.35);
      let nx = col + dx / d * shove, ny = row + dy / d * shove;
      // Walking into you: slide sideways around you instead of stalling against you
      if ((c.dcol || 0) * -dx + (c.drow || 0) * -dy > 0) {
        const px = -dy / d, py = dx / d, sgn = Math.sign((c.dcol || 0) * px + (c.drow || 0) * py) || 1;
        nx += px * sgn * Math.max(shove, 0.03) * 1.5; ny += py * sgn * Math.max(shove, 0.03) * 1.5;
      }
      if (isPassable(map, nx, row)) col = nx;
      if (isPassable(map, col, ny)) row = ny;
    }
    return col === c.col && row === c.row ? c : { ...c, col, row };
  });
  // (Dec 22, Corban: they were piling on top of each other) Each keeps a footprint by its body size on
  // screen (an adult Ramtarug about half a tile across each way, a baby less, Duskhowl more), and two
  // keep apart by the sum of theirs, pushed firmly apart. Left alone: a baby by its mother, tiny ones,
  // and anything in the water next to something on the bank.
  const R = crowd.map(c => (c.dead || c.isEgg || c.pupaCell || c.air || c.perch || c.riding != null) ? 0 : bodyRadius(c));
  const wet = crowd.map(c => tileAt(map, c.col, c.row) === "water");
  for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) {
    if (R[i] < 0.12 || R[j] < 0.12 || wet[i] !== wet[j]) continue;
    const a = crowd[i], b = crowd[j];
    let dx = b.col - a.col, dy = b.row - a.row, d = Math.hypot(dx, dy);
    let min = R[i] + R[j];
    if (a.motherId === b.id || b.motherId === a.id) { if (lifeStage(a).id === "baby" || lifeStage(b).id === "baby") min = Math.min(min, 0.25); }
    if (d >= min) continue;
    const k = Math.min(0.12, (min - d) * 0.5);
    if (d < 0.0001) { const t = Math.random() * Math.PI * 2; dx = Math.cos(t); dy = Math.sin(t); d = 1; }
    const ux = dx / d * k, uy = dy / d * k;
    if (isPassable(map, a.col - ux, a.row - uy)) crowd[i] = { ...crowd[i], col: a.col - ux, row: a.row - uy };
    if (isPassable(map, b.col + ux, b.row + uy)) crowd[j] = { ...crowd[j], col: b.col + ux, row: b.row + uy };
  }
  return crowd;
}
