import { critterFit, CRITTER_CAP } from "../sim/critters.js";
import { LENS } from "./playerLight.js";
import { TS } from "../config.js";
import { PLANT_SPECIES } from "../plants/plants.js";
import { TILES, treeStands } from "./tiles.js";
import { bodyRadius } from "../sim/movement.js";
import { lifeStage, speciesOf, creatureSprite, facingOf, glowLevel, drawGlowing, drawHalo, lanternOf, groundShadow, liesFlat, flies } from "../creatures/species.jsx";
import { FLIERS } from "../sim/birds.js";
import { hiddenPupa } from "../sim/pupa.js";
import { dnaColor } from "../creatures/dna.js";

// ─── Low top-down renderer ────────────────────────────────────────────────────
// Placeholder art drawn in code until real tiles and sprites exist. Ground is drawn
// at half resolution and scaled up, so it reads as chunky pixel art.
const P = TS / 2; // art pixels per tile

// Small deterministic random numbers, so a tile always looks the same
function hash(a, b, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const GROUND = {
  grass:  [[95,154,69],[79,138,60],[116,173,82]],
  flower: [[95,154,69],[79,138,60],[116,173,82]],
  tree:   [[95,154,69],[79,138,60],[116,173,82]],
  dirt:   [[138,106,69],[122,92,58],[156,122,82]],
  stone:  [[138,138,134],[118,118,114],[160,160,154]],
  marsh:  [[95,127,72],[80,112,63],[110,143,85]],
  reeds:  [[95,127,72],[80,112,63],[110,143,85]],
  water:  [[63,127,160],[55,111,143],[111,168,196]],
  sand:   [[204,182,128],[188,166,112],[220,200,148]],
  path:   [[150,118,80],[134,104,70],[168,136,96]],
  edge:   [[64,112,56],[54,98,48],[78,128,66]],
  mother: [[95,154,69],[79,138,60],[116,173,82]],
  landdoor: [[95,154,69],[79,138,60],[116,173,82]],
  needles:  [[150,112,72],[132,98,62],[168,128,84]],
  pine:     [[150,112,72],[132,98,62],[168,128,84]],
  clay:     [[176,86,50],[156,72,42],[192,106,64]],
  granite:  [[150,148,140],[130,128,122],[172,170,160]],
  tallgrass:[[84,140,60],[70,124,52],[104,160,72]],
  kudzu:    [[52,104,40],[44,90,34],[70,124,52]],
  creek:    [[86,150,172],[74,136,158],[130,186,206]],
  shoal:    [[80,140,165],[72,124,150],[160,156,144]],
  spring:   [[95,154,69],[79,138,60],[116,173,82]],
  door:     [[95,154,69],[79,138,60],[116,173,82]],
};
export const SOIL_COLORS = { rich:"rgba(60,40,20,0.85)", poor:"rgba(180,150,100,0.85)", sandy:"rgba(240,215,140,0.85)", rocky:"rgba(150,150,150,0.85)", mineral:"rgba(120,200,200,0.85)" };
const FLOWER_COLORS = [[236,120,170],[250,220,90],[245,245,240],[190,150,240]];

// The ground is painted in 16×16-tile chunks, each only when it first comes into
// view, at half resolution (scaled up when drawn) so a big map stays light on a phone.
const CHUNK = 16;
export function buildGround(map) { return { map, chunks: new Map() }; }
function paintChunk(map, cx, cy) {
  const ROWS = map.length, COLS = map[0].length;
  const small = document.createElement("canvas");
  small.width = CHUNK * P; small.height = CHUNK * P;
  const sctx = small.getContext("2d");
  const img = sctx.createImageData(small.width, small.height);
  const ox = cx * CHUNK, oy = cy * CHUNK;
  const put = (x, y, [r, g, b]) => { x -= ox * P; y -= oy * P; if (x < 0 || y < 0 || x >= small.width || y >= small.height) return; const i = (y * small.width + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; };
  const tileOf = (c, r) => map[Math.max(0, Math.min(ROWS - 1, r))][Math.max(0, Math.min(COLS - 1, c))];
  const wet = t => t === "water" || t === "creek" || t === "shoal";
  for (let r = oy; r < Math.min(ROWS, oy + CHUNK); r++) for (let c = ox; c < Math.min(COLS, ox + CHUNK); c++) {
    const t = map[r][c];
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
      // Blend into the neighbouring tile near the edges
      let src = t;
      const edge = Math.min(x, y, P - 1 - x, P - 1 - y);
      if (edge < 2 && hash(c * P + x, r * P + y, 7) < (edge === 0 ? 0.45 : 0.2)) {
        const nc = x < 2 ? c - 1 : x > P - 3 ? c + 1 : c;
        const nr = y < 2 ? r - 1 : y > P - 3 ? r + 1 : r;
        const n = tileOf(nc, nr);
        if ((n !== "water" || t === "water") && n !== "edge") src = n;
      }
      const pal = GROUND[src] || GROUND.grass;
      const v = hash(c * P + x, r * P + y);
      let col = v < 0.2 ? pal[1] : v < 0.27 ? pal[2] : pal[0];
      if (wet(src) && (y + Math.floor(hash(c, r, x >> 2) * 8)) % 7 === 0 && v < 0.5) col = src === "water" ? pal[2] : [190, 220, 230];
      if (src === "shoal" && hash(c * 3 + (x >> 2), r * 3 + (y >> 2), 21) < 0.38) col = hash(c, r, x + y) < 0.5 ? [132, 128, 118] : [156, 152, 140];
      if (src === "marsh" && v > 0.94) col = GROUND.water[0];
      if (src === "granite" && v > 0.97) col = [178, 186, 120]; // lichen
      if (src === "needles" && v > 0.93) col = [110, 78, 48];
      if (src === "clay" && v > 0.95) col = [210, 140, 96];
      if (src === "flower" && v > 0.965) col = FLOWER_COLORS[Math.floor(hash(x, y, c + r) * 4)];
      put(c * P + x, r * P + y, col);
    }
    // Dark shore line where water meets land
    if (t === "water") {
      for (let i = 0; i < P; i++) {
        if (!wet(tileOf(c, r - 1))) put(c * P + i, r * P, [70, 62, 44]);
        if (!wet(tileOf(c - 1, r))) put(c * P, r * P + i, [70, 62, 44]);
        if (!wet(tileOf(c + 1, r))) put(c * P + P - 1, r * P + i, [70, 62, 44]);
      }
    }
  }
  sctx.putImageData(img, 0, 0);
  return small;
}
function drawGround(ctx, ground, cam, W, H) {
  const map = ground.map, span = CHUNK * TS;
  const cx0 = Math.max(0, Math.floor(cam.x / span)), cx1 = Math.min(Math.ceil(map[0].length / CHUNK) - 1, Math.floor((cam.x + W) / span));
  const cy0 = Math.max(0, Math.floor(cam.y / span)), cy1 = Math.min(Math.ceil(map.length / CHUNK) - 1, Math.floor((cam.y + H) / span));
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const k = cx + "," + cy;
    let ch = ground.chunks.get(k);
    if (!ch) { ch = paintChunk(map, cx, cy); ground.chunks.set(k, ch); }
    ctx.drawImage(ch, cx * span - cam.x, cy * span - cam.y, span, span);
  }
}

// ─── Placeholder object sprites (drawn once) ──────────────────────────────────
function pixelCanvas(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g);
  return c;
}
const TREE = pixelCanvas(24, 34, g => {
  g.fillStyle = "#5c4028"; g.fillRect(10, 22, 4, 11); g.fillStyle = "#47301e"; g.fillRect(10, 22, 1, 11);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  blob(12, 14, 11, "#2e5f36"); blob(9, 11, 8, "#3f7a42"); blob(8, 8, 4, "#5c9a52");
});
const HEDGE = pixelCanvas(24, 30, g => {
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  blob(12, 18, 12, "#24502c"); blob(7, 14, 7, "#2f6236"); blob(17, 13, 7, "#2f6236"); blob(8, 10, 3, "#4c8a48"); blob(16, 9, 3, "#4c8a48");
});
// The mother plant: a broad-leafed plant cradling your homebase pod
const MOTHER = pixelCanvas(40, 52, g => {
  g.fillStyle = "#3f6b2e"; g.fillRect(19, 26, 3, 24);
  const leaf = (x, y, w, h, col, flip) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w, h, flip ? 0.6 : -0.6, 0, Math.PI * 2); g.fill(); };
  leaf(10, 38, 10, 4, "#4f8a3a", false); leaf(30, 38, 10, 4, "#4f8a3a", true);
  leaf(9, 28, 9, 4, "#5f9e44", false); leaf(31, 28, 9, 4, "#5f9e44", true);
  g.fillStyle = "#c9a26a"; g.beginPath(); g.ellipse(20, 15, 10, 13, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e0bf86"; g.beginPath(); g.ellipse(17, 11, 4, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#7fe0a0"; g.fillRect(20, 6, 2, 18);
  g.fillStyle = "#4f8a3a"; g.beginPath(); g.ellipse(20, 3, 6, 3, 0, 0, Math.PI * 2); g.fill();
});
const REEDS = [0, 1, 2].map(k => pixelCanvas(16, 18, g => {
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(hash(k, i) * 15), h = 8 + Math.floor(hash(i, k, 3) * 9);
    g.fillStyle = hash(k, i, 5) < 0.5 ? "#7f9f4a" : "#6a8a3e"; g.fillRect(x, 18 - h, 1, h);
    if (hash(k, i, 9) < 0.35) { g.fillStyle = "#7a5434"; g.fillRect(x, 18 - h, 1, 3); }
  }
}));
const TALLGRASS = [0, 1, 2].map(k => pixelCanvas(16, 18, g => {
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(hash(k, i, 31) * 15), h = 7 + Math.floor(hash(i, k, 33) * 8);
    g.fillStyle = hash(k, i, 35) < 0.5 ? "#6fa64a" : "#5b8f3e"; g.fillRect(x, 18 - h, 1, h);
    if (hash(k, i, 37) < 0.25) { g.fillStyle = "#c9c27a"; g.fillRect(x, 18 - h, 1, 2); }
  }
}));
const KUDZU = [0, 1, 2].map(k => pixelCanvas(16, 18, g => {
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(hash(k, i, 41) * 14), y = 4 + Math.floor(hash(i, k, 43) * 12);
    g.fillStyle = hash(k, i, 45) < 0.5 ? "#3f8a32" : "#2f6f28"; g.fillRect(x, y, 3, 2); g.fillRect(x + 1, y - 1, 1, 1);
  }
  if (hash(k, 9, 47) < 0.6) { g.fillStyle = "#8a4fb0"; g.fillRect(4 + k * 3, 3, 1, 3); }
}));
const PINE = pixelCanvas(20, 40, g => {
  g.fillStyle = "#5c3a22"; g.fillRect(9, 14, 3, 26);
  const tuft = (x, y, w, col) => { g.fillStyle = col; g.fillRect(x - w, y, w * 2, 3); g.fillRect(x - w + 1, y - 1, w * 2 - 2, 1); };
  tuft(10, 4, 5, "#2f5a2c"); tuft(10, 9, 7, "#2a5228"); tuft(10, 14, 6, "#2f5a2c"); tuft(9, 2, 3, "#3f7238");
});
const DOOR = pixelCanvas(40, 52, g => {
  g.fillStyle = "#3f6b2e"; g.fillRect(4, 18, 6, 32); g.fillRect(30, 18, 6, 32);
  g.fillStyle = "#4f8a3a"; g.beginPath(); g.arc(20, 20, 16, Math.PI, 0); g.lineWidth = 6; g.strokeStyle = "#4f8a3a"; g.stroke();
  g.fillStyle = "#c9a26a"; g.fillRect(10, 18, 20, 32); g.beginPath(); g.arc(20, 18, 10, Math.PI, 0); g.fill();
  g.fillStyle = "#9ff0b8"; g.fillRect(12, 20, 16, 30); g.beginPath(); g.arc(20, 20, 8, Math.PI, 0); g.fill();
  g.fillStyle = "#5f9e44"; [[6, 14], [34, 14], [20, 2], [10, 6], [30, 6]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 5, 3, 0.4, 0, Math.PI * 2); g.fill(); });
});
// Player placeholder: 4 facings × 2 walking frames
function drawPerson(g, facing, frame) {
  const skin = "#e8be96", hair = "#5a3220", shirt = "#3c64c8", pants = "#323246";
  g.fillStyle = hair; g.fillRect(4, 0, 8, 3);
  g.fillStyle = skin; g.fillRect(4, 2, 8, 6);
  g.fillStyle = hair;
  if (facing === "up") g.fillRect(4, 2, 8, 5);
  else if (facing === "left") g.fillRect(8, 2, 4, 4);
  else if (facing === "right") g.fillRect(4, 2, 4, 4);
  else g.fillRect(4, 2, 8, 1);
  g.fillStyle = "#1e1e1e";
  if (facing === "down") { g.fillRect(6, 5, 1, 1); g.fillRect(9, 5, 1, 1); }
  if (facing === "left") g.fillRect(5, 5, 1, 1);
  if (facing === "right") g.fillRect(10, 5, 1, 1);
  g.fillStyle = shirt; g.fillRect(3, 8, 10, 8);
  g.fillStyle = pants;
  const step = frame ? 1 : 0;
  g.fillRect(4, 16, 3, 6 - step); g.fillRect(9, 16, 3, 5 + step);
}
const PERSON = {};
["down", "up", "left", "right"].forEach(f => { PERSON[f] = [0, 1].map(fr => pixelCanvas(16, 22, g => drawPerson(g, f, fr))); });

// ─── Camera ───────────────────────────────────────────────────────────────────
export function cameraFor(player, W, H, map) {
  const mw = map[0].length * TS, mh = map.length * TS;
  let x = player.col * TS - W / 2, y = player.row * TS - H / 2;
  x = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, x));
  y = mh <= H ? (mh - H) / 2 : Math.max(0, Math.min(mh - H, y));
  return { x: Math.round(x), y: Math.round(y) };
}

// ─── Drawing ──────────────────────────────────────────────────────────────────
export function drawWorld(ctx, W, H, state, map, ground, tick, overlay = null, land = null, target = null, focusId = null) {
  frameNo++;
  const cam = cameraFor(state.player, W, H, map);
  const COLS = map[0].length, ROWS = map.length;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0e0e0e"; ctx.fillRect(0, 0, W, H);
  drawGround(ctx, ground, cam, W, H);
  if (overlay && land) drawOverlay(ctx, overlay, land, cam, W, H, state.critters);
  if (target) { // the patch you'd plant in
    ctx.strokeStyle = "rgba(190,255,190,0.85)"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.strokeRect(target.c * TS - cam.x + 2, target.r * TS - cam.y + 2, TS - 4, TS - 4); ctx.setLineDash([]);
  }

  // Everything upright is sorted by where it touches the ground, back to front
  const items = [];
  const rustling = new Set((state.rustles || []).map(x => x.c + "," + x.r));
  // (trees stand tall, so look a little past the screen's edges and well below it for ones whose crowns reach in)
  const c0 = Math.max(0, Math.floor(cam.x / TS) - 5), c1 = Math.min(map[0].length - 1, Math.ceil((cam.x + W) / TS) + 5);
  const r0 = Math.max(0, Math.floor(cam.y / TS) - 1), r1 = Math.min(map.length - 1, Math.ceil((cam.y + H) / TS) + 11);
  const worldLights = [];
  // (the mother plant shines far beyond the screen, so look for it a long way out)
  if (state.sky && state.sky.dark > 0.02) for (let r = Math.max(0, r0 - 16); r <= Math.min(ROWS - 1, r1 + 16); r++) for (let c = Math.max(0, c0 - 16); c <= Math.min(COLS - 1, c1 + 16); c++)
    if (map[r][c] === "mother" && (r < r0 || r > r1 || c < c0 || c > c1)) worldLights.push({ x: c * TS + TS / 2 - cam.x, y: r * TS + TS * 0.2 - cam.y, r: TS * 15, k: 0.85, col: [160, 255, 185], soft: true });
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const t = map[r][c];
    if (t === "mother") items.push({ y: r + 0.95, tall: c, draw: () => drawMother(ctx, c, r, cam, tick) });
    // At night the mother plant lights the homebase: bright close by, fading to dark about 15 tiles out
    if (t === "mother") worldLights.push({ x: c * TS + TS / 2 - cam.x, y: r * TS + TS * 0.2 - cam.y, r: TS * 15, k: 0.85 + Math.sin(tick * 0.03) * 0.04, col: [160, 255, 185], soft: true });
    else if (t === "door") {
      items.push({ y: r + 0.95, draw: () => drawDoor(ctx, c, r, cam, tick) });
      // Your doorway home shines out into the dark, about 3 tiles, fading to dark
      worldLights.push({ x: c * TS + TS / 2 - cam.x, y: r * TS + TS / 2 - cam.y, r: TS * 3, k: 0.9, col: [170, 255, 190], fade: true });
    }
    else if (t === "landdoor") {
      items.push({ y: r + 0.95, tall: c, draw: () => drawDoor(ctx, c, r, cam, tick) });
      worldLights.push({ x: c * TS + TS / 2 - cam.x, y: r * TS + TS / 2 - cam.y, r: TS * 3, k: 0.9, col: [170, 255, 190], fade: true });
    }
    else if (t === "spring") items.push({ y: r + 0.3, draw: () => drawSpring(ctx, c, r, cam, tick) });
    else if ((t === "tree" || t === "pine") && !treeStands(map, c, r)) items.push({ y: r + 0.98, draw: () => drawCover(ctx, "tallgrass", c, r, cam, tick, false) }); // (a tree that doesn't stand out: undergrowth)
    else if (t === "pine") items.push({ y: r + 0.95, tall: c, draw: () => { if (!drawTreeArt(ctx, "pine", c, r, cam, null)) drawPine(ctx, c, r, cam); } });
    else if (t === "edge") items.push({ y: r + 0.95, tall: c, draw: () => drawHedge(ctx, c, r, cam) });
    else if (t === "tree") items.push({ y: r + 0.95, tall: c, draw: () => { if (!drawTreeArt(ctx, "oak", c, r, cam, null)) drawTree(ctx, c, r, cam); } });
    else if (TILES[t]?.object) items.push({ y: r + 0.95, tall: c, draw: () => drawTree(ctx, c, r, cam) });
    else if (TILES[t]?.cover) items.push({ y: r + 0.98, draw: () => drawCover(ctx, t, c, r, cam, tick, rustling.has(c + "," + r)) });
  }
  // (Dec 28, Corban) only plants that stand up can hide you: low ones (moss, algae, wildflowers, and any
  // seedling) stay drawn inside the see-through circle round you
  for (const p of state.plants) items.push({ y: p.row, tall: LOW_PLANTS.has(p.species) || (p.stage ?? 3) < 2 ? null : p.col, draw: () => drawPlant(ctx, p, cam) });
  // Dens: at home, each creature's pod is planted around the mother plant
  if (state.pods && state.pods.length) {
    let mc = -1, mr = -1;
    for (let r = 0; r < ROWS && mc < 0; r++) for (let c = 0; c < COLS; c++) if (map[r][c] === "mother") { mc = c; mr = r; break; }
    const home = new Set(state.creatures.filter(c => !c.isEgg).map(c => c.id)), sealed = new Set((state.stored || []).map(c => c.id));
    // (Dec 21: a stored creature's den is drawn sealed, a closed pod; past 24 dens only the first are drawn)
    const dens = state.pods.filter(p => home.has(p.creatureId) || sealed.has(p.creatureId)).slice(0, 24);
    if (mc >= 0) dens.forEach((p, i) => {
      const a = -Math.PI / 2 + (i / Math.max(dens.length, 6)) * Math.PI * 2, rad = 2.1 + (i >= 12 ? 1 : 0);
      const col = mc + 0.5 + Math.cos(a) * rad, row = mr + 0.6 + Math.sin(a) * rad * 0.8;
      items.push({ y: row, draw: () => drawDen(ctx, col, row, p.size, cam, sealed.has(p.creatureId)) });
      // Each den glows faintly at night, so the more creatures you have, the brighter the middle
      worldLights.push({ x: col * TS - cam.x, y: row * TS - cam.y - 4, r: TS * 1.6, k: 0.55, col: [180, 255, 200] });
    });
  }
  for (const rm of state.remains || []) items.push({ y: rm.row - 0.3, draw: () => drawRemains(ctx, rm, cam, state.clock || 0) });
  for (const cr of state.surfaced || []) items.push({ y: cr.row - 0.2, draw: () => drawCritter(ctx, cr, tick, cam, state.clock || 0) });
  curMap = map;
  // Things creatures leave about (part 7): a patch of dug earth, a Shoalclaw's mud chimney
  for (const pr of state.props || []) items.push({ y: pr.type === "dug" ? pr.row - 0.6 : pr.row, draw: () => drawProp(ctx, pr, cam) });
  // (a perched bird draws just after its tree; one in the air over everything on the ground)
  prepFamilies(state.creatures);
  { let n = 0; const vx = W / TS, vy = H / TS, cx = cam.x / TS, cy = cam.y / TS;
    for (const cr of state.creatures) if (cr.col > cx - 1 && cr.col < cx + vx + 1 && cr.row > cy - 1 && cr.row < cy + vy + 2) n++;
    crowd.on = n > 60; crowd.col = state.player.col; crowd.row = state.player.row; }
  for (const cr of state.creatures) if (cr.riding == null && !(cr.isEgg && cr.carriedBy != null)) items.push({ y: cr.perch ? cr.perch.r + 0.96 : cr.air ? 1e6 : cr.row, draw: () => drawCreature(ctx, cr, tick, cam, cr.id === focusId) });
  items.push({ y: state.player.row, draw: () => drawPlayer(ctx, state.player, cam, (state.sky?.dark ?? 0) > FLASHLIGHT_DARK) });
  items.sort((a, b) => a.y - b.y);
  // Anything tall standing in front of you near enough to cover you (trees of every kind, young trees and
  // plants, hedges, the mother plant) is drawn on its own layer with a soft round window cut around you
  // (Dec 17), so you can see yourself and what's next to you
  const pl = state.player, hx = pl.col * TS - cam.x, hy = pl.row * TS - cam.y + 6 - 18;
  for (const it of items) {
    // (Dec 20: one thing that fails to draw is skipped rather than stopping everything after it)
    if (it.tall == null || it.y <= pl.row + 0.05 || it.y > pl.row + 7 || Math.abs(it.tall + 0.5 - pl.col) > 6) { try { it.draw(); } catch (e) { drawFailed(e); } continue; }
    // (Dec 20, for speed: only the square around the window goes through a separate layer; the rest of the
    // tree is drawn straight on, clipped out of that square. Before, every tree in front of you cost a
    // whole-screen layer, eight of them a frame in a busy homebase)
    const real = ctx, T = real.getTransform();
    // (Dec 26: a fixed-size square, so walking doesn't resize the layer canvas every frame, which is slow on phones)
    const SZ = Math.ceil(2 * HOLE_R * T.a) + 2, X0 = Math.floor(T.a * (hx - HOLE_R) + T.e), Y0 = Math.floor(T.d * (hy - HOLE_R) + T.f), X1 = X0 + SZ, Y1 = Y0 + SZ;
    real.save(); real.setTransform(1, 0, 0, 1, 0, 0); real.beginPath(); real.rect(-1e5, -1e5, 2e5, 2e5); real.rect(X0, Y0, X1 - X0, Y1 - Y0); real.clip("evenodd"); real.setTransform(T);
    try { it.draw(); } catch (e) { drawFailed(e); } finally { real.restore(); }
    if (!layerCv) layerCv = document.createElement("canvas");
    if (layerCv.width !== X1 - X0 || layerCv.height !== Y1 - Y0) { layerCv.width = X1 - X0; layerCv.height = Y1 - Y0; }
    const g = layerCv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, layerCv.width, layerCv.height);
    g.setTransform(T.a, 0, 0, T.d, T.e - X0, T.f - Y0); g.imageSmoothingEnabled = false;
    ctx = g; try { it.draw(); } catch (e) { drawFailed(e); } finally { ctx = real; }
    const gr = g.createRadialGradient(hx, hy, 0, hx, hy, HOLE_R);
    // (Dec 17, Corban: trees in the window 90% see-through, so you can barely still see them)
    gr.addColorStop(0, "rgba(0,0,0,0.9)"); gr.addColorStop(0.5, "rgba(0,0,0,0.9)"); gr.addColorStop(0.78, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = gr; g.beginPath(); g.arc(hx, hy, HOLE_R, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = "source-over";
    real.save(); real.setTransform(1, 0, 0, 1, 0, 0); real.drawImage(layerCv, X0, Y0); real.restore();
  }

  // Health bars over a fight out in the world
  for (const b of state.bars || []) {
    const x = Math.round(b.col * TS - cam.x - 14), y = Math.round(b.row * TS - cam.y - 52);
    ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(x - 1, y - 1, 30, 6);
    const v = Math.max(0, Math.min(1, b.v));
    ctx.fillStyle = v > 0.5 ? "#4ade80" : v > 0.2 ? "#facc15" : "#f87171"; ctx.fillRect(x, y, Math.round(28 * v), 4);
    if (b.mine) { ctx.strokeStyle = "#a7f3d0"; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, 31, 7); }
  }
  if (state.sky && state.sky.dark > 0.02) drawNight(ctx, W, H, cam, state, worldLights);
  drawFloats(ctx, state.floats, tick, cam);
}

// ─── Night (decided Nov 30) ───────────────────────────────────────────────────
// A dark blue layer, as dark as the moon allows, with holes cut where there's light: a short
// headlamp beam the way you face, a little light around you, and light from creatures (a
// Glimmerwick's lantern, a Flintback's fire; much more from one following you with its
// light-the-way move). Nocturnal creatures out in the dark show eyeshine.
const NOCTURNAL = new Set(["possumbra", "duskhowl"]);
// Where each night creature's eyes are on its sprite (pixels on the 96×96 image), by stage and
// direction, read off the sprites by hand. No entry = its eyes can't be seen from that side.
const EYES = {"possumbra":{"baby":{"south":[[37.6,53],[52.4,53]],"south-east":[[54.8,57.6],[66,53.6]],"east":[[68,50.6],[76.6,46.4]],"north-east":[[73,42]],"north-west":[[23.4,42]],"west":[[27.8,50.6],[19.4,46.4]],"south-west":[[27.4,54],[38,57.2]]},"adolescent":{"south":[[41,60],[51,60]],"south-east":[[60.6,62.6],[69.8,61.6]],"east":[[77,56.4]],"north-east":[[77.4,43.6]],"north-west":[[19.4,44]],"west":[[18.6,56]],"south-west":[[21.6,62],[30.4,63]]},"adult":{"south":[[34.6,62],[46.6,62]],"south-east":[[59.4,63.6],[70.4,62.6]],"east":[[77,58.4],[86.4,54.4]],"north-east":[[81.2,47.2]],"north-west":[[15.4,47.4]],"west":[[19,58.4],[10,56]],"south-west":[[21.6,63],[32.8,63]]},"elder":{"south":[[38.6,65],[50.2,65]],"south-east":[[61,64.2],[72,63.2]],"east":[[78,59.4],[87.6,57.6]],"north-east":[[81.6,48.6]],"north-west":[[14.6,48.4]],"west":[[18.2,59],[8.6,57.6]],"south-west":[[20,63.4],[31.4,63.4]]}},"duskhowl":{"baby":{"south":[[38,41.6],[52.4,41.6]],"south-east":[[60,46.4],[71,43.6]],"east":[[77,38.4]],"west":[[18.6,38.4]],"south-west":[[20,44],[31.4,46.4]]},"adolescent":{"south":[[36.5,61.5],[48.5,61.5]],"south-east":[[73.3,61.7],[84,62]],"east":[[83.3,47.7]],"west":[[11.7,47.7]],"south-west":[[21.7,61.7],[11,62]]},"adult":{"south":[[30,59.7],[40.5,60]],"south-east":[[73.5,62],[84.3,61.3]],"east":[[81.8,47.8]],"west":[[13.2,47.8]],"south-west":[[10.7,61.3],[21.5,62]]},"elder":{"south":[[36,68.6],[48.4,68.6]],"south-east":[[69,68.6],[80,68.6]],"east":[[83,52.4],[92,52.4]],"north-east":[[90,42.4]],"north-west":[[6,42]],"west":[[13,52.4],[4,52.4]],"south-west":[[16,68.6],[27,68.6]]}}};
let frameNo = 0;
const drawnAt = new Map(); // where each creature was drawn this frame (for eyeshine)
const FACE_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
// (Dec 8: the beam follows the sprite's 8 directions)
const DIR_ANGLE = { east: 0, "south-east": Math.PI / 4, south: Math.PI / 2, "south-west": 3 * Math.PI / 4, west: Math.PI, "north-west": -3 * Math.PI / 4, north: -Math.PI / 2, "north-east": -Math.PI / 4 };
export const FLASHLIGHT_DARK = 0.3; // dark enough to take the flashlight out
let nightCv = null;
// A creature's light is on when it's lighting the way for you out in Atlanta, or at home when
// you've used its light-the-way move on it (on until you put it out) or just petted it (a while)
export const PET_LIGHT_MS = 30 * 60000;
const lightOn = (c, clock) => !!c.lightOn || (c.litUntil != null && clock < c.litUntil);
// How strongly a creature lighting the way cuts the dark (0.95 until Dec 6; softer now)
const LEAD_K = 0.75;
function creatureLight(c, follow, tick, clock = 0) {
  const sp = c.species, st = lifeStage(c).id, lead = (follow && follow.id === c.id && follow.light) || lightOn(c, clock);
  if (sp === "glimmerwick") {
    // (decided Dec 1) Glowworms and pupae give no light. An adult or elder only blinks its tail
    // (drawn over the dark below) unless its light is on.
    if (st === "baby" || st === "adolescent") return null;
    const lv = glowOf(c, st);
    if (lead) return { r: 4 * (0.75 + 0.25 * lv), k: LEAD_K, col: [200, 255, 100], lead: true };
    return null;
  }
  if (sp === "flintback") {
    const fl = 0.9 + 0.1 * Math.sin(tick * 0.37 + c.id) * Math.sin(tick * 0.13);
    const by = { baby: [1.4, [255, 140, 45]], adolescent: [2.2, [255, 125, 35]], adult: [3.6, [255, 110, 25]], elder: [1.8, [230, 70, 35]] }[st] || [1.4, [255, 150, 55]];
    if (lead) return { r: by[0] * fl, k: LEAD_K, col: by[1], lead: true };
    if (st === "adult") return { r: 1.3 * fl, k: 0.7, col: by[1] };           // on fire anyway
    if (st === "elder") return { r: 0.7, k: 0.45, col: by[1] };               // a red coal
  }
  return null;
}
function drawNight(ctx, W, H, cam, state, worldLights = []) {
  const sk = state.sky, tick = state.tick || 0;
  // (a creature lighting the way for you makes the whole night a little lighter, as well as its own circle)
  const leading = (state.creatures || []).some(c => !c.isEgg && creatureLight(c, state.follow, tick, state.clock || 0)?.lead);
  const a = leading && sk.darkLit != null ? sk.darkLit : sk.dark;
  if (!nightCv) nightCv = document.createElement("canvas");
  if (nightCv.width !== Math.ceil(W) || nightCv.height !== Math.ceil(H)) { nightCv.width = Math.ceil(W); nightCv.height = Math.ceil(H); }
  const g = nightCv.getContext("2d");
  g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H);
  // The night is a blue filter multiplied over the world (Dec 6, after Corban's reference picture):
  // colours stay rich (grass a deep teal-green, water a deep blue, trees dark silhouettes) instead
  // of greying out. Moonlight makes the filter paler and cooler. Lights cut holes in it.
  const ml = Math.max(0, Math.min(1, sk.moonlight ?? 0)), mix = (x, y) => Math.round(x + (y - x) * ml);
  const am = Math.min(0.97, a + 0.25 * (1 - (sk.day ?? 0))); // (a multiplied layer needs to be stronger to be as dark)
  g.fillStyle = `rgba(${mix(12, 34)},${mix(28, 58)},${mix(70, 118)},${am})`; g.fillRect(0, 0, W, H);
  const lights = [];
  const pl = state.player, px = pl.col * TS - cam.x, py = pl.row * TS - cam.y;
  // The flashlight: a beam from your hand the way you face (8 ways), and a little light on yourself
  const ang = pl.dir8 ? DIR_ANGLE[pl.dir8] : FACE_ANGLE[pl.facing] ?? Math.PI / 2;
  const lens = lensAt && lensAt.frame === frameNo ? { x: lensAt.x - cam.x, y: lensAt.y - cam.y } : { x: px + Math.cos(ang) * 5, y: py - 8 + Math.sin(ang) * 3 };
  // (only once it's dark enough that he's holding it: at dusk the beam came on before the sprite switched)
  if ((sk.dark ?? 0) > FLASHLIGHT_DARK) {
    lights.push({ x: px, y: py - 14, r: TS * 1.0, k: 0.75, col: [255, 200, 115] });
    lights.push({ x: lens.x, y: lens.y, r: TS * 5, k: 1, col: [255, 200, 115], cone: ang, fade: true }); // about 5 tiles, fading to dark
  }
  lights.push(...worldLights);
  const eyes = [];
  for (const c of state.creatures) {
    if (c.isEgg) continue;
    const x = c.col * TS - cam.x, y = c.row * TS - cam.y;
    if (x < -TS * 6 || x > W + TS * 6 || y < -TS * 6 || y > H + TS * 6) continue;
    const L = creatureLight(c, state.follow, tick, state.clock || 0);
    if (L) lights.push({ x, y: y - TS * 0.6, r: TS * L.r, k: L.k, col: L.col });
    // (Dec 28, Corban: no eyeshine while a Possumbra plays dead: its eyes are shut)
    if (NOCTURNAL.has(c.species) && c.wild !== false && c.mood !== "dead" && Math.hypot(c.col - pl.col, c.row - pl.row) < 8) eyes.push(c);
  }
  g.globalCompositeOperation = "destination-out";
  for (const L of lights) {
    const gr = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
    if (L.fade) { gr.addColorStop(0, `rgba(0,0,0,${L.k})`); gr.addColorStop(0.3, `rgba(0,0,0,${L.k * 0.85})`); gr.addColorStop(0.65, `rgba(0,0,0,${L.k * 0.4})`); gr.addColorStop(1, "rgba(0,0,0,0)"); }
    // (the mother plant: since Dec 6 a gentler middle and more light further out, the same light in all)
    else if (L.soft) { gr.addColorStop(0, `rgba(0,0,0,${L.k * 0.55})`); gr.addColorStop(0.35, `rgba(0,0,0,${L.k * 0.506})`); gr.addColorStop(0.7, `rgba(0,0,0,${L.k * 0.251})`); gr.addColorStop(1, "rgba(0,0,0,0)"); }
    else { gr.addColorStop(0, `rgba(0,0,0,${L.k})`); gr.addColorStop(0.55, `rgba(0,0,0,${L.k * 0.6})`); gr.addColorStop(1, "rgba(0,0,0,0)"); }
    g.fillStyle = gr; g.beginPath();
    if (L.cone != null) { g.moveTo(L.x, L.y); g.arc(L.x, L.y, L.r, L.cone - 0.5, L.cone + 0.5); g.closePath(); }
    else g.arc(L.x, L.y, L.r, 0, Math.PI * 2);
    g.fill();
  }
  ctx.save(); ctx.globalCompositeOperation = "multiply"; ctx.drawImage(nightCv, 0, 0, W, H);
  // …and the edges of the view fall away into deeper dark
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, `rgba(5,10,30,${0.55 * a})`);
  ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); ctx.restore();
  // A Glimmerwick's blinking tail shows through the dark, as it does by day
  for (const c of state.creatures) {
    if (c.species !== "glimmerwick" || c.isEgg || hiddenPupa(c)) continue;
    const st = lifeStage(c).id; if (st === "baby" || st === "adolescent") continue;
    const at = drawnAt.get(c.id); if (!at || at.frame !== frameNo) continue;
    const img = creatureSprite(c, st, facingOf(c)), L = lanternOf(img); if (!L?.only) continue;
    const lv = Math.max(0, Math.min(1, glowOf(c, st)));
    ctx.save(); ctx.globalAlpha = lv; ctx.imageSmoothingEnabled = false;
    ctx.drawImage(L.only, at.left, Math.round(at.top), Math.round(at.h), Math.round(at.h)); ctx.restore();
    drawHalo(ctx, at.left + L.cx * at.h / L.w, at.top + L.cy * at.h / L.w, L.r * at.h / L.w * 2.4, lv, L.color);
  }
  // Light has a colour: the headlamp warm yellow, a Glimmerwick green-yellow, fire orange
  ctx.save(); ctx.globalCompositeOperation = "overlay";
  for (const L of lights) {
    const [r, gg, b] = L.col, gr = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
    const v = (L.soft ? 0.3 : 0.55) * L.k * a;
    if (L.soft) for (const [at, m] of SOFT_TINT) gr.addColorStop(at, `rgba(${r},${gg},${b},${v * m})`);
    else { gr.addColorStop(0, `rgba(${r},${gg},${b},${v})`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`); }
    ctx.fillStyle = gr; ctx.beginPath();
    if (L.cone != null) { ctx.moveTo(L.x, L.y); ctx.arc(L.x, L.y, L.r, L.cone - 0.5, L.cone + 0.5); ctx.closePath(); }
    else ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // …and a soft wash of the light's own colour, so fire reads orange and a Glimmerwick green
  ctx.globalCompositeOperation = "screen";
  for (const L of lights) {
    if (L.cone != null) continue;
    const [r, gg, b] = L.col, gr = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 0.8);
    if (L.soft) for (const [at, m] of SOFT_TINT) gr.addColorStop(at, `rgba(${r},${gg},${b},${0.22 * L.k * a * m})`);
    else { gr.addColorStop(0, `rgba(${r},${gg},${b},${0.22 * L.k * a})`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`); }
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(L.x, L.y, L.r * 0.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Eyeshine: a nocturnal creature in the dark shows two glowing eyes
  if (a > 0.35) for (const c of eyes) {
    const at = drawnAt.get(c.id); if (!at) continue;
    const x = at.x, y = at.top + at.h * 0.5;
    let litHere = 0;
    for (const L of lights) { const d = Math.hypot(x - L.x, y - L.y); if (d < L.r * 0.6) litHere = 1; }
    if (litHere) continue;
    // Its eyes, right where they are on its sprite
    const spots = EYES[c.species]?.[lifeStage(c).id]?.[facingOf(c)];
    if (!spots) continue;
    const k = at.h / 96, sz = Math.max(2, Math.round(k * 2.5));
    ctx.fillStyle = "rgba(255,236,150,0.95)";
    for (const [ex, ey] of spots) ctx.fillRect(Math.round(at.left + ex * k - sz / 2), Math.round(at.top + ey * k - sz / 2), sz, sz);
  }
}

// ─── Tree art (Dec 4) ─────────────────────────────────────────────────────────
// Painted oaks and pines (public/trees/<kind>/<shape>/<season>.png, 192×256). The season follows
// the real date: spring from mid-March, summer from June, fall (oaks bronze) from October,
// winter (oaks bare) from late December. Each map tree gets one of three grown shapes and a
// left-right flip from its spot, so a forest doesn't repeat. A tree you'd be hidden behind
// goes see-through. Each tree also gets one of TINTS small colour shifts (Dec 5): its leaves a
// little more yellow or blue-green, a touch lighter or darker, so no two neighbours match exactly.
// The mother plant's colour fades out flatter too: less in the middle, more further out, same in all (Dec 6)
const SOFT_TINT = [[0, 0.71], [0.35, 0.65], [0.7, 0.32], [1, 0]];
export const TREE_SCALE = (() => { try { const v = +new URLSearchParams(location.search).get("treescale"); return v > 0 ? v : 1; } catch { return 1; } })(); // (?treescale=0.6 to try other sizes; 0.45 until Dec 5, then 0.6, then 1 with trees 3 apart)
// Each map tree is its own height (Dec 5): 80% to 120% of the average, picked from its spot
const TREE_VARY = 0.2;
const treeSrc = {}, treeScaled = new Map();
export function seasonNow(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate(), md = m * 100 + day;
  return md >= 315 && md < 601 ? "spring" : md >= 601 && md < 1001 ? "summer" : md >= 1001 && md < 1221 ? "fall" : "winter";
}
const EVERGREEN = { pine: true };
const TINTS = 8;
// Tint n: hue turn (degrees), saturation and lightness multipliers. Hue moves only on coloured
// pixels (leaves), scaled by how colourful they are, so grey-brown bark barely changes.
const tintOf = n => [[0, 1, 1], [-6, 1.06, 0.95], [6, 0.94, 1.04], [-3, 0.96, 1.06], [8, 1.04, 0.97], [-8, 0.93, 1.01], [3, 1.08, 0.94], [-2, 1, 0.92]][n % TINTS];
function tintCanvas(cv, n) {
  const [dh, ks, kl] = tintOf(n); if (!dh && ks === 1 && kl === 1) return cv;
  const g = cv.getContext("2d"), im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    let h = 0, l = (mx + mn) / 2, s = 0;
    if (mx !== mn) { const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn); h = mx === r ? (gg - b) / dd + (gg < b ? 6 : 0) : mx === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4; h *= 60; }
    h = (h + dh * Math.min(1, s * 2) + 360) % 360; s = Math.min(1, s * ks); l = Math.min(1, l * kl);
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, hk = h / 360;
    const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    d[i] = Math.round(f(hk + 1 / 3) * 255); d[i + 1] = Math.round(f(hk) * 255); d[i + 2] = Math.round(f(hk - 1 / 3) * 255);
  }
  g.putImageData(im, 0, 0); return cv;
}
function treeImage(kind, shape, flip, tint = 0) {
  const season = EVERGREEN[kind] ? "summer" : seasonNow(), key = kind + "/" + shape + "/" + season + (flip ? "-f" : "") + "/" + (tint % TINTS);
  let cv = treeScaled.get(key);
  if (cv) return cv;
  const path = kind + "/" + shape + "/" + season;
  let img = treeSrc[path];
  if (!img) { img = treeSrc[path] = new Image(); img.src = (import.meta.env.BASE_URL || "/") + "trees/" + path + ".png"; }
  if (!img.complete || !img.naturalWidth) return null;
  // (scaled once and kept, so a forest is cheap to draw)
  cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * TREE_SCALE); cv.height = Math.round(img.naturalHeight * TREE_SCALE);
  const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
  if (flip) { g.translate(cv.width, 0); g.scale(-1, 1); }
  g.drawImage(img, 0, 0, cv.width, cv.height);
  treeScaled.set(key, tintCanvas(cv, tint)); return cv;
}
const tileHash = (c, r, k) => { let h = (c * 374761393 + r * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Draw a tree standing at the bottom middle of (x, y); returns false if its art isn't loaded yet
// (the window layer has its own canvas: a tree's own drawing uses holeCv, and sharing it made a tree
// resize and clear the very layer it was being drawn into, Dec 20)
let layerCv = null;
const LOW_PLANTS = new Set(["bogmoss", "algae", "wildflower"]);
const holeCvs = new Map(); const HOLE_R = 100; // (the window cut through a tree you're behind)
function drawTreeAt(ctx, kind, shape, flip, x, y, player, cam, tint = 0, size = 1) {
  const img = treeImage(kind, shape, flip, tint); if (!img) return false;
  const cv = { width: Math.round(img.width * size), height: Math.round(img.height * size) };
  const left = Math.round(x - cv.width / 2), top = Math.round(y - cv.height + 2);
  // You behind it (above its base and within its crown): instead of fading the whole tree (until Dec 17),
  // a round window is cut through it around you, fading out toward its edge, so the rest of the tree stays solid
  let hole = null;
  if (player) {
    const ppx = player.col * TS - cam.x, ppy = player.row * TS - cam.y;
    // (Dec 17: any tree standing in front of you whose drawing reaches into the window gets cut, so you can
    // see what's around you, not just the one tree you're behind)
    const hx = ppx, hy = ppy - 18, nx = Math.max(left, Math.min(hx, left + cv.width)), ny = Math.max(top, Math.min(hy, top + cv.height));
    if (ppy < y - 4 && Math.hypot(hx - nx, hy - ny) < HOLE_R) hole = { x: hx - left, y: hy - top };
  }
  ctx.globalAlpha = 0.22; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y - 2, cv.width * 0.22, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  if (!hole) { ctx.drawImage(img, left, top, cv.width, cv.height); return true; }
  // (Dec 26: one scratch canvas per tree size, so it isn't reallocated every frame)
  const hk = cv.width + "x" + cv.height; let hc = holeCvs.get(hk);
  if (!hc) { hc = document.createElement("canvas"); hc.width = cv.width; hc.height = cv.height; holeCvs.set(hk, hc); }
  const holeCv = hc, g = holeCv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, cv.width, cv.height);
  g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
  // (Dec 17, Corban: larger, with a gradient) clear in the middle, fading back to the tree toward the edge
  const R = HOLE_R, gr = g.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, R);
  gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.45, "rgba(0,0,0,0.95)"); gr.addColorStop(0.75, "rgba(0,0,0,0.5)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(hole.x, hole.y, R, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = "source-over";
  ctx.drawImage(holeCv, left, top);
  return true;
}
function drawTreeArt(ctx, kind, c, r, cam, player) {
  const shape = "grown" + (1 + Math.floor(tileHash(c, r, 1) * 3)), flip = tileHash(c, r, 2) < 0.5;
  return drawTreeAt(ctx, kind, shape, flip, c * TS + TS / 2 - cam.x, r * TS + TS - 2 - cam.y, player, cam, Math.floor(tileHash(c, r, 3) * TINTS), 1 - TREE_VARY + 2 * TREE_VARY * tileHash(c, r, 4));
}
// ─── Birds in trees (Dec 6) ───────────────────────────────────────────────────
// Where a tree tile's drawing sits, in world pixels (as drawTreeArt draws it)
function treeBox(map, c, r) {
  const t = map[r]?.[c], kind = t === "pine" ? "pine" : t === "tree" ? "oak" : null; if (!kind) return null;
  const shape = "grown" + (1 + Math.floor(tileHash(c, r, 1) * 3)), flip = tileHash(c, r, 2) < 0.5;
  const img = treeImage(kind, shape, flip, Math.floor(tileHash(c, r, 3) * TINTS)); if (!img) return null;
  const size = 1 - TREE_VARY + 2 * TREE_VARY * tileHash(c, r, 4), w = Math.round(img.width * size), h = Math.round(img.height * size);
  const x = c * TS + TS / 2, y = r * TS + TS - 2;
  return { img, w, h, left: Math.round(x - w / 2), top: Math.round(y - h + 2), baseY: y };
}
// The outline of a tree drawing: for each column, its topmost leafy pixel (cached per drawing)
const treeTops = new WeakMap();
function topsOf(img) {
  let t = treeTops.get(img); if (t) return t;
  const g = img.getContext("2d"), d = g.getImageData(0, 0, img.width, img.height).data, W = img.width, H = img.height;
  const top = new Array(W).fill(-1), solid = y => { const out = []; for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 200) out.push(x); return out; };
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 200) { top[x] = y; break; }
  t = { top, solid, W, H }; treeTops.set(img, t); return t;
}
// Where a perched bird's feet go, in world pixels: out on top of the canopy ("top"), or
// tucked into the leaves about two fifths of the way down ("roost")
function perchPoint(map, p) {
  const b = treeBox(map, p.c, p.r); if (!b) return null;
  const T = topsOf(b.img), k = b.w / T.W;
  if (p.kind === "top") {
    // a column near the middle whose top is among the highest
    const xs = []; for (let x = Math.floor(T.W * 0.25); x < T.W * 0.75; x++) if (T.top[x] >= 0) xs.push(x);
    if (!xs.length) return null;
    const hi = Math.min(...xs.map(x => T.top[x])), good = xs.filter(x => T.top[x] <= hi + T.H * 0.06);
    const x = good[Math.floor(p.s * good.length)];
    return { x: b.left + x * k, y: b.top + (T.top[x] + 3) * k, box: b, kind: "top" };
  }
  if (p.kind === "trunk") { // clinging to the trunk, below the leaves (a Thrummet)
    return { x: b.left + b.w * (0.47 + 0.06 * p.s), y: b.baseY - b.h * (0.16 + 0.1 * p.s), box: b, kind: "trunk" };
  }
  const y = Math.round(T.H * 0.42), row = T.solid(y); if (!row.length) return null;
  const a = row[0], z = row[row.length - 1], x = Math.round(a + (z - a) * (0.25 + 0.5 * p.s));
  return { x: b.left + x * k, y: b.top + y * k, box: b, kind: "roost" };
}
// How high above the ground a bird is: perched, or along its flight (rising from or
// dropping to a perch, or in a low arc between two spots on the ground)
function birdLift(map, c, h) {
  const at = p => { if (!p) return 0; const q = perchPoint(map, p); return q ? Math.max(0, (p.r + 0.95) * TS + 6 - q.y - h * 0.1) : 0; };
  if (c.perch) return at(c.perch);
  const a = c.air; if (!a) return 0;
  const t = a.t, ease = t * t * (3 - 2 * t), d = Math.hypot(a.tc - a.fc, a.tr - a.fr);
  return at(a.fp) * (1 - ease) + at(a.tp) * ease + Math.sin(Math.PI * t) * Math.min(26, 8 + d * 2);
}
function drawTree(ctx, c, r, cam) {
  const x = c * TS - cam.x, y = r * TS - cam.y;
  ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 3, 12, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(TREE, x + TS / 2 - 24, y + TS - 68, 48, 68);
}
function drawHedge(ctx, c, r, cam) {
  const x = c * TS - cam.x, y = r * TS - cam.y;
  ctx.drawImage(HEDGE, x - 8, y + TS - 60, 48, 60);
}
function drawMother(ctx, c, r, cam, tick) {
  const x = c * TS - cam.x, y = r * TS - cam.y;
  ctx.globalAlpha = 0.28; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 3, 20, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  const glow = 0.25 + Math.sin(tick * 0.06) * 0.12;
  ctx.globalAlpha = glow; ctx.fillStyle = "#9ff0b8"; ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 70, 24, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(MOTHER, x + TS / 2 - 40, y + TS - 104, 80, 104);
}
function drawPine(ctx, c, r, cam) {
  const x = c * TS - cam.x, y = r * TS - cam.y;
  ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 3, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(PINE, x + TS / 2 - 20, y + TS - 80, 40, 80);
}
export function drawDoorAt(ctx, c, r, cam, tick) { drawDoor(ctx, c, r, cam, tick); }
function drawDoor(ctx, c, r, cam, tick) {
  const x = c * TS - cam.x, y = r * TS - cam.y;
  ctx.globalAlpha = 0.25 + Math.sin(tick * 0.06) * 0.1; ctx.fillStyle = "#9ff0b8"; ctx.beginPath(); ctx.ellipse(x + TS / 2, y + TS - 40, 26, 34, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.drawImage(DOOR, x + TS / 2 - 40, y + TS - 104, 80, 104);
}
function drawSpring(ctx, c, r, cam, tick) {
  const x = c * TS - cam.x + TS / 2, y = r * TS - cam.y + TS / 2;
  ctx.fillStyle = "#8a8678"; ctx.beginPath(); ctx.ellipse(x, y, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5fb8d8"; ctx.beginPath(); ctx.ellipse(x, y, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#bfe9f5"; const k = (tick * 0.04) % 1;
  ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(x, y, 4 + k * 8, 2 + k * 5, 0, 0, Math.PI * 2); ctx.strokeStyle = "#e6fbff"; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillRect(x - 6, y - 3, 3, 1);
}
function drawOverlay(ctx, mode, land, cam, W, H, critters = null) {
  const COLS = land.cells[0].length, ROWS = land.cells.length;
  // (Dec 28, Corban) one kind of critter: how many on each tile, and empty ground that would suit them
  if (mode.startsWith("bug:")) {
    const k = mode.slice(4);
    const c0 = Math.max(0, Math.floor(cam.x / TS)), c1 = Math.min(COLS - 1, Math.ceil((cam.x + W) / TS));
    const r0 = Math.max(0, Math.floor(cam.y / TS)), r1 = Math.min(ROWS - 1, Math.ceil((cam.y + H) / TS));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const cell = land.cells[r][c]; if (cell.edge) continue;
      const n = critters?.[c + "," + r]?.[k] || 0, x = c * TS - cam.x + 1, y = r * TS - cam.y + 1;
      if (n >= 1) { ctx.fillStyle = `rgba(245,${Math.round(200 - Math.min(1, n / CRITTER_CAP) * 130)},40,${0.35 + 0.5 * Math.min(1, n / CRITTER_CAP)})`; ctx.fillRect(x, y, TS - 2, TS - 2); }
      else {
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x, y, TS - 2, TS - 2);
        // (a small pale dot: empty, but the ground would suit them)
        if (!cell.water && critterFit(k, cell) >= 0.4) { ctx.fillStyle = "rgba(200,245,170,0.8)"; ctx.beginPath(); ctx.arc(x + TS / 2 - 1, y + TS / 2 - 1, 3, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    return;
  }
  const c0 = Math.max(0, Math.floor(cam.x / TS)), c1 = Math.min(COLS - 1, Math.ceil((cam.x + W) / TS));
  const r0 = Math.max(0, Math.floor(cam.y / TS)), r1 = Math.min(ROWS - 1, Math.ceil((cam.y + H) / TS));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const cell = land.cells[r][c]; if (cell.edge) continue;
    let col;
    if (mode === "soil") col = SOIL_COLORS[cell.soil];
    else if (mode === "veg") col = cell.water ? "rgba(40,90,220,0.6)" : cell.trample >= 6 && cell.veg <= 1 ? "rgba(220,180,120,0.9)" : ["rgba(170,120,70,0.85)","rgba(150,200,90,0.85)","rgba(70,160,70,0.85)","rgba(20,90,40,0.9)"][cell.veg];
    else if (mode === "wet") col = cell.water ? "rgba(40,90,220,0.9)" : `hsla(${Math.round(42 + cell.wet * 180)},70%,${Math.round(60 - cell.wet * 20)}%,0.65)`;
    else col = `hsla(${Math.round(220 - cell.temp * 215)},70%,55%,0.6)`;
    ctx.fillStyle = col; ctx.fillRect(c * TS - cam.x + 1, r * TS - cam.y + 1, TS - 2, TS - 2);
  }
}
// Cover a creature can hide in; a rustling patch shakes and throws off a leaf or two
function drawCover(ctx, t, c, r, cam, tick, rustle) {
  const jig = rustle ? Math.round(Math.sin(tick * 0.9 + c) * 2) : 0;
  const x = c * TS - cam.x + jig, y = r * TS - cam.y;
  const set = t === "kudzu" ? KUDZU : t === "tallgrass" ? TALLGRASS : REEDS;
  ctx.drawImage(set[(c * 7 + r * 3) % 3], x, y + TS - 36, TS, 36);
  if (rustle) {
    ctx.fillStyle = t === "kudzu" ? "#7cc04f" : "#b6d68a";
    for (let i = 0; i < 3; i++) { const p = (tick * 0.05 + i / 3) % 1; ctx.globalAlpha = 1 - p; ctx.fillRect(x + 6 + i * 9, y + TS - 30 - p * 16, 3, 2); }
    ctx.globalAlpha = 1;
  }
}
function drawPlant(ctx, p, cam) {
  const x = Math.round(p.col * TS - cam.x), y = Math.round(p.row * TS - cam.y + 8);
  if ((p.species === "oak" || p.species === "pine") && p.stage >= 2 && drawTreeAt(ctx, p.species, p.stage === 2 ? "sapling" : "young", (p.id ?? 0) % 2 === 1, x, y, null, cam, Math.floor(tileHash(p.col ?? 0, p.row ?? 0, 3) * TINTS))) return; // a planted tree: a sapling, then a young tree (painted art)
  const px = (dx, dy, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + dx * 2, y + dy * 2, w * 2, h * 2); };
  if (p.stage === 0) { px(-3, -1, 6, 1, "#6b4a2c"); px(-2, -2, 4, 1, "#7f5a36"); px(0, -2, 1, 1, "#c8a46a"); return; } // a seed in a little mound of soil
  if (p.stage === 1) { px(-1, -2, 1, 2, "#7fc26a"); px(0, -3, 1, 3, "#94d47a"); return; } // sprout
  const full = p.stage === 3 ? 0.5 + p.energy * 0.5 : 0.55;
  if (p.species === "cattail") {
    const n = p.stage === 3 ? 5 : 3, h = Math.round((p.stage === 3 ? 11 : 6) * full);
    for (let i = 0; i < n; i++) {
      const dx = -3 + Math.round(i * 6 / Math.max(1, n - 1)), hh = h - (i % 2) * 2;
      px(dx, -hh, 1, hh, i % 2 ? "#5f8f3a" : "#77a64a");
      if (p.stage === 3 && i % 2 === 0 && p.energy > 0.3) px(dx, -hh - 2, 1, 3, "#7a4a28");
    }
  } else if (PLANT_SPECIES[p.species]?.pod) {
    // Marsh pod plant: a leafy stalk hung with round pods, bigger pods for the bigger seed types
    const big = 2;
    const h = p.stage === 3 ? 7 + big * 2 : 5;
    px(0, -h, 1, h, "#4f7f2e"); px(-2, -h + 2, 2, 1, "#6a9f3c"); px(1, -h + 4, 2, 1, "#6a9f3c");
    if (p.stage === 3) for (const [dx, dy] of [[-2 - big, -h + 3], [1, -h + 5], [-1 - big, -h + 7]].slice(0, 2 + (big > 1 ? 1 : 0))) {
      px(dx, dy, big + 1, big + 1, "#2f3a1e"); px(dx, dy, big, big, "#b9c97a"); px(dx, dy, 1, 1, "#eef2d8");
    }
  } else if (p.species === "oak" || p.species === "pine") {
    // A young tree, then a tree: a trunk and a round crown (oak) or a tall cone (pine)
    const big = p.stage === 3 ? 1 : 0.55, th = Math.round(7 * big) + 2;
    px(0, -th, 1, th, "#5a3e24"); if (p.stage === 3) px(-1, -2, 3, 2, "#5a3e24");
    if (p.species === "oak") {
      const r = Math.round(5 * big) + 1;
      px(-r, -th - r * 2 + 1, r * 2 + 1, r * 2, "#2f5a26"); px(-r + 1, -th - r * 2, r * 2 - 1, r * 2 + 2, "#3b6e2e"); px(-r + 2, -th - r * 2 + 1, r - 1, r - 1, "#5a8f3e");
    } else {
      const h = Math.round(12 * big) + 3;
      for (let i = 0; i < h; i++) { const w = Math.max(1, Math.round((i / h) * 4 * big) + 1); px(-w, -th - h + i, w * 2 + 1, 1, i % 3 ? "#1f4a2a" : "#2e6236"); }
    }
  } else if (p.species === "wildflower") {
    const n = p.stage === 3 ? 4 : 2, cols = ["#f4e27a", "#ffffff", "#e9a3c9", "#b48ee0"];
    for (let i = 0; i < n; i++) { const dx = -3 + i * 2, h = 3 + (i % 2) * 2; px(dx, -h, 1, h, "#5f8a3a"); if (p.stage === 3 && p.energy > 0.2) px(dx - 0 , -h - 1, 1, 1, cols[i % 4]); }
  } else if (p.species === "algae") {
    const w = Math.round((p.stage === 3 ? 6 : 4) * full) + 1;
    px(-w, -1, w * 2, 1, "#2f6a4a"); px(-w + 1, -2, w * 2 - 2, 1, "#3f8a5a"); px(-w + 2, -2, 1, 1, "#9fd8a0"); px(w - 3, -1, 1, 1, "#9fd8a0");
  } else if (p.species === "kudzu") {
    // Broad three-part leaves heaped up, with purple flower spikes when grown
    const w = Math.round((p.stage === 3 ? 6 : 3) * full) + 1;
    px(-w, -3, w * 2, 3, "#3d7a2c"); px(-w + 1, -5, w * 2 - 2, 2, "#4f9438"); px(-2, -6, 4, 1, "#62a84a");
    if (p.stage === 3 && p.energy > 0.4) { px(-w + 1, -7, 1, 2, "#8e5bbf"); px(w - 2, -6, 1, 2, "#8e5bbf"); }
  } else { // bog moss: a soft cushion that swells as it grows
    const w = Math.round((p.stage === 3 ? 6 : 4) * full) + 1;
    px(-w, -2, w * 2, 2, "#4f7f2e"); px(-w + 1, -3, w * 2 - 2, 1, "#6a9f3c"); px(-w + 2, -4, Math.max(1, w * 2 - 4), 1, "#8cc152");
    if (p.stage === 3 && p.energy > 0.5) { px(-2, -5, 1, 1, "#d0503c"); px(2, -5, 1, 1, "#d0503c"); }
  }
  if (p.health < 0.6) { ctx.globalAlpha = 0.35; ctx.fillStyle = "#8a6a3a"; ctx.fillRect(x - 10, y - 20, 20, 20); ctx.globalAlpha = 1; }
}
// A den: a pod planted in the ground with its arched doorway open
function drawDen(ctx, col, row, size, cam, sealed = false) {
  const x = col * TS - cam.x, y = row * TS - cam.y + 4, k = { small: 0.7, medium: 1, large: 1.3 }[size] || 1;
  ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(x, y + 1, 9 * k, 3 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2f3a1e"; ctx.beginPath(); ctx.ellipse(x, y - 5 * k, 8.5 * k, 7.5 * k, 0, Math.PI, 0); ctx.lineTo(x + 8.5 * k, y); ctx.lineTo(x - 8.5 * k, y); ctx.fill();
  ctx.fillStyle = "#9fb860"; ctx.beginPath(); ctx.ellipse(x, y - 5 * k, 7.5 * k, 6.5 * k, 0, Math.PI, 0); ctx.lineTo(x + 7.5 * k, y); ctx.lineTo(x - 7.5 * k, y); ctx.fill();
  ctx.fillStyle = "#c9dc8a"; ctx.fillRect(x - 5 * k, y - 9 * k, 2 * k, 2 * k);
  if (sealed) {   // closed over, with a seam and a soft glow: someone's asleep inside
    ctx.fillStyle = "#b9d27a"; ctx.beginPath(); ctx.ellipse(x, y - 2 * k, 3.2 * k, 3.6 * k, 0, Math.PI, 0); ctx.lineTo(x + 3.2 * k, y); ctx.lineTo(x - 3.2 * k, y); ctx.fill();
    ctx.fillStyle = "#6f8a3a"; ctx.fillRect(x - 0.5, y - 8 * k, 1, 8 * k);
    ctx.fillStyle = "rgba(190,255,210,0.35)"; ctx.beginPath(); ctx.ellipse(x, y - 4 * k, 5 * k, 4 * k, 0, 0, Math.PI * 2); ctx.fill();
  } else { ctx.fillStyle = "#1c2412"; ctx.beginPath(); ctx.ellipse(x, y - 2 * k, 3 * k, 3.5 * k, 0, Math.PI, 0); ctx.lineTo(x + 3 * k, y); ctx.lineTo(x - 3 * k, y); ctx.fill(); }
}
// Remains: one plain look per body size (small, medium, large), fading over their last half-day
const REMAINS_MS = 2 * 24 * 3600000;
// A critter that's come up to the surface: a few pixels, each kind its own shape
function drawCritter(ctx, cr, tick, cam, clock) {
  const x = Math.round(cr.col * TS - cam.x), y = Math.round(cr.row * TS - cam.y);
  const fade = cr.until ? Math.max(0, Math.min(1, (cr.until - clock) / 1500)) : 1;
  ctx.globalAlpha = Math.max(0.25, fade);
  const w = Math.floor(tick / 6) % 2, dir = cr.dx < 0 ? -1 : 1, px = (dx, dy, ww = 1, hh = 1) => ctx.fillRect(x + dx * dir - (dir < 0 ? ww - 1 : 0), y + dy, ww, hh);
  ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x - 3, y + 2, 7, 1);
  if (cr.kind === "worm") { ctx.fillStyle = "#c77d7d"; px(-4, w ? 0 : -1, 2, 1); px(-2, w ? -1 : 0, 2, 1); px(0, w ? 0 : -1, 2, 1); px(2, -1, 2, 1); ctx.fillStyle = "#e0a0a0"; px(3, -1); }
  else if (cr.kind === "beetle") { ctx.fillStyle = "#1f2f1c"; px(-3, -3, 6, 4); ctx.fillStyle = "#3d5a3a"; px(-2, -3, 4, 3); ctx.fillStyle = "#8fbf7a"; px(-1, -3, 1, 1); ctx.fillStyle = "#1f2f1c"; px(3, -2, 1, 2); if (w) { px(-3, 1); px(2, 1); } else { px(-2, 1); px(1, 1); } }
  else if (cr.kind === "snail") { ctx.fillStyle = "#d8c9a6"; px(-4, 0, 7, 1); px(2, -2, 1, 2); ctx.fillStyle = "#8a6a3a"; px(-3, -4, 4, 4); ctx.fillStyle = "#b89a6a"; px(-2, -3, 2, 2); ctx.fillStyle = "#5a4020"; px(-2, -3); }
  else if (cr.kind === "cricket") { ctx.fillStyle = "#5a4a22"; px(-3, -2, 6, 2); ctx.fillStyle = "#7a6a3a"; px(-2, -3, 3, 1); ctx.fillStyle = "#3a2e14"; px(-4, w ? -4 : -3, 1, 3); px(2, -1, 2, 1); px(4, -3, 1, 1); px(-2, 0); px(1, 0); }
  else if (cr.kind === "grub") { ctx.fillStyle = "#e8dcc0"; px(-3, -2, 2, 3); px(-1, 0, 3, 1); px(1, -1, 2, 2); ctx.fillStyle = "#a8763a"; px(2, -1); }
  else if (cr.kind === "ant") { ctx.fillStyle = "#3a1a10"; for (const o of [-5, 0, 4]) { px(o - 1, w ? -1 : 0, 1, 1); px(o, -1, 2, 1); px(o + 2, -1, 1, 1); } }
  ctx.globalAlpha = 1;
}

function drawRemains(ctx, r, cam, clock) {
  const x = r.col * TS - cam.x, y = r.row * TS - cam.y + 4;
  const k = { small: 0.6, medium: 1, large: 1.45 }[r.size] || 1;
  const left = 1 - (clock - r.diedAt) / REMAINS_MS;
  ctx.globalAlpha = Math.max(0.15, Math.min(1, left * 4)) * Math.min(1, 0.4 + (r.energy ?? 1) / (r.food || 1) * 0.6);
  // a patch of darker, richer ground with a few sprouts
  ctx.fillStyle = "rgba(60,44,28,0.45)"; ctx.beginPath(); ctx.ellipse(x, y, 14 * k, 5 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6fb24a"; for (const [dx, dy] of [[-11, -1], [10, 1], [-4, 3]]) ctx.fillRect(x + dx * k, y + dy * k - 3, 1, 3);
  // a few pale bones: a skull, ribs and a long bone
  ctx.fillStyle = "#2a2622";
  ctx.beginPath(); ctx.ellipse(x - 6 * k, y - 3 * k, 4 * k + 1, 3 * k + 1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8e0cc";
  ctx.beginPath(); ctx.ellipse(x - 6 * k, y - 3 * k, 4 * k, 3 * k, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2a2622"; ctx.fillRect(x - 8 * k, y - 4 * k, Math.max(1, 1.5 * k), Math.max(1, 1.5 * k));
  ctx.strokeStyle = "#e8e0cc"; ctx.lineWidth = Math.max(1, 1.4 * k);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + (1 + i * 3) * k, y - 1 * k, 3 * k, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(x + 2 * k, y + 2 * k); ctx.lineTo(x + 11 * k, y + 1 * k); ctx.stroke();
  ctx.globalAlpha = 1;
}
// Every species' egg looks the same, so what's inside is a surprise. It rocks a little when it's nearly ready.
function drawEgg(ctx, c, tick, cam, focused) {
  const x = c.col * TS - cam.x, y = c.row * TS - cam.y + 4;
  const rock = (c.incubation || 0) > 0.85 ? Math.sin(tick * 0.4 + c.id) * 0.18 : 0;
  ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, y + 1, 5, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rock);
  ctx.fillStyle = "#2a2420"; ctx.beginPath(); ctx.ellipse(0, -6, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#efe6cf"; ctx.beginPath(); ctx.ellipse(0, -6, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fffaf0"; ctx.fillRect(-2, -10, 2, 2);
  ctx.fillStyle = "#a08a6a"; ctx.fillRect(1, -7, 1, 1); ctx.fillRect(-2, -4, 1, 1); ctx.fillRect(2, -3, 1, 1);
  ctx.restore();
  if (focused) { ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6 + Math.sin(tick * 0.15) * 0.2; ctx.beginPath(); ctx.ellipse(x, y + 1, 8, 3, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
}
let curMap = null;
function drawProp(ctx, p, cam) {
  const x = p.col * TS - cam.x, y = p.row * TS - cam.y;
  if (p.type === "dug") { // rooted-up earth with a few crumbs
    ctx.fillStyle = "rgba(74,52,32,0.85)"; ctx.beginPath(); ctx.ellipse(x, y + 4, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8a6440"; for (const [dx, dy] of [[-9, 1], [8, 3], [-4, -1], [11, 6], [3, 8]]) ctx.fillRect(Math.round(x + dx), Math.round(y + dy), 2, 2);
  } else if (p.type === "chimney") drawChimney(ctx, x, y, 1);
}
// A crayfish mud chimney: a little tower of mud pellets with a hole in the top (k: how built, 0–1)
function drawChimney(ctx, x, y, k) {
  const rows = Math.max(1, Math.round(5 * k));
  for (let i = 0; i < rows; i++) {
    const w = 9 - i * 0.9, yy = y + 4 - i * 3.2;
    ctx.fillStyle = i % 2 ? "#7a5a3a" : "#6a4c30"; ctx.beginPath(); ctx.ellipse(x, yy, w, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#8f6d48"; ctx.fillRect(Math.round(x - w + 2), Math.round(yy - 2), 2, 1); ctx.fillRect(Math.round(x + w - 4), Math.round(yy - 1), 2, 1);
  }
  if (k >= 1) { ctx.fillStyle = "#2a1c12"; ctx.beginPath(); ctx.ellipse(x, y + 4 - (rows - 1) * 3.2 - 0.5, 3, 1.4, 0, 0, Math.PI * 2); ctx.fill(); }
}
// Earth or mud flying from a creature at work (digging, building)
function drawFlecks(ctx, x, y, tick, col) {
  ctx.fillStyle = col;
  for (let i = 0; i < 9; i++) { const p = ((tick * 0.07) + i / 9) % 1, a = i * 1.3; ctx.globalAlpha = 1 - p * 0.8; ctx.fillRect(Math.round(x + Math.cos(a) * 16 * p), Math.round(y - Math.sin(p * Math.PI) * 14 - 2), 3, 3); }
  ctx.globalAlpha = 1;
}
// A Scuffinch's song: notes drifting up
function drawNotes(ctx, x, y, tick) {
  ctx.save(); ctx.textAlign = "center";
  for (let i = 0; i < 2; i++) { const p = ((tick / 40) + i / 2) % 1; ctx.globalAlpha = Math.sin(p * Math.PI); ctx.font = `bold ${9 + i * 2}px serif`; ctx.fillStyle = "#fef3c7"; ctx.fillText("♪", x + 6 + p * 10 + i * 4, y - p * 14); }
  ctx.restore();
}
// A Thrummet droning up in its tree (now and then, by day): sound waves pulsing out both sides
function drawDrone(ctx, x, y, h, tick) {
  ctx.save(); ctx.strokeStyle = "#fef3c7"; ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const p = ((tick / 18) + i / 3) % 1, r = h * (0.28 + p * 0.35);
    ctx.globalAlpha = (1 - p) * 0.8;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x, y, r, s < 0 ? Math.PI * 0.8 : -Math.PI * 0.2, s < 0 ? Math.PI * 1.2 : Math.PI * 0.2); ctx.stroke(); }
  }
  ctx.restore();
}
// Asleep in a burrow (shelter.js): only the mound of dug earth and the dark hole show, with z's
function drawBurrow(ctx, c, tick, cam, focused) {
  const x = c.col * TS - cam.x, y = c.row * TS - cam.y + 4;
  if (focused) { ctx.globalAlpha = 0.55 + Math.sin(tick * 0.15) * 0.2; ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, 13, 5.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.fillStyle = "#5b3f28"; ctx.beginPath(); ctx.ellipse(x, y - 1, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a5636"; ctx.beginPath(); ctx.ellipse(x - 2, y - 3, 8, 3.2, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#1c120b"; ctx.beginPath(); ctx.ellipse(x + 3, y, 4.2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  drawZzz(ctx, x + 4, y - 8, tick, c.id);
  if (!c.wild || c.released) {
    ctx.font = "bold 9px Georgia"; ctx.textAlign = "center"; ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(c.name || "", x + 1, y + 13);
    ctx.fillStyle = focused ? "#fde68a" : "#f1f5e8"; ctx.fillText(c.name || "", x, y + 12); ctx.textAlign = "left";
  }
}
// Asleep (its rest time): little z's drifting up from it
function drawZzz(ctx, x, y, tick, id) {
  ctx.save(); ctx.font = "bold 9px Georgia"; ctx.textAlign = "center";
  for (let i = 0; i < 3; i++) {
    const p = ((tick + (Number(id) || 0) * 13) / 70 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9; ctx.font = `bold ${7 + Math.round(p * 5)}px Georgia`;
    ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillText("z", x + p * 8 + 1, y - p * 16 + 1);
    ctx.fillStyle = "#e0e7ff"; ctx.fillText("z", x + p * 8, y - p * 16);
  }
  ctx.restore();
}
// A bird up a tree or in the air (birds.js): perched it stands on its branch (tucked into the
// leaves to roost, the leaves in front of its lower half); flying it flaps (its two flight
// drawings in turn) above its shadow on the ground
function drawBird(ctx, c, tick, cam, focused) {
  const st = lifeStage(c), sp = speciesOf(c), h = 50 * c.dna.size * st.scale * (sp.sizeMul || 1);
  const dir = facingOf(c);
  let x, footY, lift = 0, pp = null;
  if (c.perch) { pp = perchPoint(curMap, c.perch); if (!pp) return false; x = pp.x - cam.x; footY = pp.y - cam.y + h * 0.1; }
  else { x = c.col * TS - cam.x; footY = c.row * TS - cam.y + 6; lift = birdLift(curMap, c, h); }
  const flap = FLIERS[c.species]?.flap || 4; // (ticks per wing position: a Thrummet buzzes, a Scuffinch flaps)
  const img = c.air ? creatureSprite(c, st.id, dir + "-fly" + (Math.floor(tick / flap) % 2 ? 2 : 1)) || creatureSprite(c, st.id, dir) : creatureSprite(c, st.id, dir);
  if (!img) return false;
  if (c.air) { // its shadow on the ground, fainter the higher it is
    const sh = groundShadow(img, false), k = h / 96;
    if (sh) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = Math.max(0.15, 0.6 - lift / 120);
      ctx.drawImage(sh.cv, Math.round(x - h / 2 + sh.dx * k), Math.round(footY - h + (sh.dy + 10) * k), Math.round(sh.cv.width * k), Math.max(1, Math.round(sh.cv.height * k))); ctx.restore(); }
  }
  const top = footY - h - lift, left = Math.round(x - h / 2);
  drawnAt.set(c.id, { x, top, h, left, frame: frameNo });
  if (focused) { ctx.globalAlpha = 0.55 + Math.sin(tick * 0.15) * 0.2; ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, footY - lift - 1, h * 0.4, h * 0.15, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.drawImage(img, left, Math.round(top), Math.round(h), Math.round(h));
  if (c.asleep) drawZzz(ctx, x + h * 0.22, top + h * 0.3, tick, c.id);
  else if (pp && c.species === "thrummet" && droning(c, tick)) drawDrone(ctx, x, top + h * 0.45, h, tick);
  else if (pp && pp.kind === "top" && c.species === "scuffinch" && ((tick + (Number(c.id) || 0) * 41) % 700) < 200) drawNotes(ctx, x, top + h * 0.3, tick); // (singing up on its treetop)
  if (pp && pp.kind === "roost") { // the leaves in front of it
    const b = pp.box, cut = Math.round(top + h * 0.62);
    ctx.save(); ctx.beginPath(); ctx.rect(left, cut, Math.round(h), Math.round(h)); ctx.clip();
    ctx.drawImage(b.img, b.left - cam.x, b.top - cam.y, b.w, b.h); ctx.restore();
  }
  if (!c.wild || c.released) {
    const label = (c.name || "") + (c.sex === "F" ? " ♀" : c.sex === "M" ? " ♂" : "");
    ctx.font = "bold 9px Georgia"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillText(label, x + 1, footY - lift + 11);
    ctx.fillStyle = focused ? "#fde68a" : "#f1f5e8"; ctx.fillText(label, x, footY - lift + 10); ctx.textAlign = "left";
  }
  return true;
}
// ─── Families and groups (part 8, Dec 7) ──────────────────────────────────────
// Young riding their mother (yours at home: separate creatures with `riding`; wild ones: the
// mother's `riders`), eggs a Shoalclaw carries, Glimmerwick flashing in step, Thrummet droning together.
let ridersOf = new Map(), eggsOf = new Map(), syncOf = new Map();
function prepFamilies(list) {
  ridersOf = new Map(); eggsOf = new Map(); syncOf = new Map();
  for (const c of list) {
    if (c.riding != null) (ridersOf.get(c.riding) || ridersOf.set(c.riding, []).get(c.riding)).push(c);
    if (c.isEgg && c.carriedBy != null) eggsOf.set(c.carriedBy, (eggsOf.get(c.carriedBy) || 0) + 1);
  }
  // Grown Glimmerwick within 6 tiles of each other flash together (like synchronous fireflies);
  // perched Thrummet within 8 tiles drone together, one joining after another
  const group = (sp, R, ok) => {
    const g = list.filter(c => c.species === sp && !c.isEgg && ok(c)).sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
    for (const c of g) {
      const near = g.filter(o => Math.hypot(o.col - c.col, o.row - c.row) < R);
      if (near.length > 1) syncOf.set(c.id, { key: Number(near[0].id) || 0, rank: near.indexOf(c) });
    }
  };
  group("glimmerwick", 6, c => lifeStage(c).id === "adult" && !c.asleep);
  group("thrummet", 8, c => !!c.perch && !c.asleep);
}
function glowOf(c, st) {
  const s = syncOf.get(c.id);
  if (!s || st !== "adult" || c.species !== "glimmerwick") return glowLevel(c, st);
  return glowLevel({ ...c, id: s.key }, st, performance.now() - ((Number(c.id) || 0) % 5) * 25); // (in step, a hair apart)
}
function droning(c, tick) {
  const s = syncOf.get(c.id), id = s ? s.key : Number(c.id) || 0, lag = s ? s.rank * 25 : 0;
  return ((((tick - lag + id * 53) % 900) + 900) % 900) < 360;
}
function drawRiders(ctx, c, x, top, h, footY, faceDir) {
  const riders = c.riders || ridersOf.get(c.id), eggs = eggsOf.get(c.id) || 0;
  if (eggs) { // a clutch of dark eggs tucked under her tail
    for (let i = 0; i < Math.min(eggs, 6); i++) { const ex = x + (i - eggs / 2) * 2.4, ey = footY - 3 - (i % 2); ctx.fillStyle = "#3b2a22"; ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#7a5a40"; ctx.fillRect(ex - 1, ey - 1, 1, 1); }
  }
  if (!riders?.length) return;
  const under = c.species === "shoalclaw";
  riders.forEach((r, i) => {
    const st = lifeStage(r), sp = speciesOf(r), img = creatureSprite(r, st.id, faceDir); if (!img) return;
    const rh = 50 * (r.dna?.size ?? 1) * st.scale * (sp.sizeMul || 1) * (under ? 0.7 : 0.8);
    const rx = x + (i - (riders.length - 1) / 2) * h * 0.18, ry = under ? footY - rh * 0.75 : top + h * 0.42 - rh * 0.75;
    ctx.drawImage(img, Math.round(rx - rh / 2), Math.round(ry), Math.round(rh), Math.round(rh));
  });
}
// A Kudzoon basking: warm light slanting down on it and a few motes drifting in it
// (fades in at the start and out at the end of its 20 seconds)
function drawBask(ctx, x, top, h, footY, tick, left) {
  const a = Math.min(1, Math.min(left, 1 - left) * 6);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const sx = x - h * 0.35 + i * h * 0.3, sway = Math.sin(tick * 0.03 + i) * 2;
    const g = ctx.createLinearGradient(0, top - h * 0.8, 0, footY);
    g.addColorStop(0, "rgba(255,236,160,0)"); g.addColorStop(0.5, `rgba(255,230,140,${0.3 * a})`); g.addColorStop(1, "rgba(255,230,140,0)");
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(sx + h * 0.35 + sway, top - h * 0.8); ctx.lineTo(sx + h * 0.47 + sway, top - h * 0.8); ctx.lineTo(sx + h * 0.12, footY); ctx.lineTo(sx, footY); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const t = (tick * 0.6 + i * 37) % 60, mx = x + Math.sin(i * 2.3 + tick * 0.02) * h * 0.3, my = top + h * 0.1 + t * 0.6;
    ctx.fillStyle = `rgba(255,245,190,${0.7 * a * (1 - t / 60)})`; ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
  }
  ctx.restore();
}
// Text drawn once into small canvases at the screen's pixel scale and reused (Dec 20, for speed)
const textCache = new Map();
const pxScale = ctx => Math.max(1, Math.round(ctx.getTransform().a * 4) / 4);
function cachedText(key, k, make) {
  const id = key + "@" + k; let v = textCache.get(id);
  if (!v) { if (textCache.size > 1500) textCache.clear(); v = make(k); textCache.set(id, v); }
  return v;
}
// a name under a creature: anchored at its baseline centre, like fillText with textAlign centre
function labelArt(label, focused, ctx) {
  return cachedText("L" + (focused ? 1 : 0) + label, pxScale(ctx), k => {
    const m = document.createElement("canvas").getContext("2d"); m.font = "bold 9px Georgia";
    const w = Math.ceil(m.measureText(label).width) + 4, hgt = 14, cv = document.createElement("canvas");
    cv.width = Math.ceil(w * k); cv.height = Math.ceil(hgt * k); const g = cv.getContext("2d"); g.scale(k, k);
    g.font = "bold 9px Georgia"; g.textAlign = "center";
    g.fillStyle = "rgba(0,0,0,0.55)"; g.fillText(label, w / 2 + 1, 11 + 1); g.fillStyle = focused ? "#fde68a" : "#f1f5e8"; g.fillText(label, w / 2, 11);
    return { cv, w, h: hgt, ax: w / 2, ay: 11 };
  });
}
function markArt(ch, ctx) {
  return cachedText("M" + ch, pxScale(ctx), k => {
    const w = 16, hgt = 16, cv = document.createElement("canvas"); cv.width = Math.ceil(w * k); cv.height = Math.ceil(hgt * k);
    const g = cv.getContext("2d"); g.scale(k, k); g.font = "11px serif"; g.textAlign = "center"; g.fillText(ch, w / 2, 12);
    return { cv, w, h: hgt, ax: w / 2, ay: 12 };
  });
}
function drawCached(ctx, a, x, y) { ctx.drawImage(a.cv, x - a.ax, y - a.ay, a.w, a.h); }
const crowd = { on: false, col: 0, row: 0 };
let failNote = 0;
function drawFailed(e) { if (Date.now() - failNote > 5000) { failNote = Date.now(); console.error("draw failed:", e); } }
function drawCreature(ctx, c, tick, cam, focused) {
  if (c.isEgg) return drawEgg(ctx, c, tick, cam, focused);
  // (Dec 21) a Shoalclaw in the water: drawn faded and blue, under the surface
  // (Dec 22) a Ramtarug wading in the shallows: drawn as it is, with water round its legs
  if (!c.wet && c.species === "ramtarug" && curMap?.[Math.floor(c.row)]?.[Math.floor(c.col)] === "water") {
    drawCreature(ctx, { ...c, wet: true }, tick, cam, focused);
    const x = c.col * TS - cam.x, y = c.row * TS - cam.y + 5, w = Math.max(8, bodyRadius(c) * TS * 0.9);
    ctx.fillStyle = "rgba(62,112,145,0.8)"; ctx.beginPath(); ctx.ellipse(x, y - 1, w, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(200,230,255,0.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y - 1, w + 2 + Math.sin(tick * 0.08) * 1.5, 7, 0, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  if (!c.wet && curMap?.[Math.floor(c.row)]?.[Math.floor(c.col)] === "water") {
    ctx.save(); ctx.globalAlpha = 0.6;
    try { drawCreature(ctx, { ...c, wet: true }, tick, cam, focused); } finally { ctx.restore(); }
    const x = c.col * TS - cam.x, y = c.row * TS - cam.y + 4;
    ctx.strokeStyle = "rgba(200,230,255,0.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 9 + Math.sin(tick * 0.08) * 1.5, 3, 0, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  if ((c.perch || c.air) && curMap && drawBird(ctx, c, tick, cam, focused)) return;
  if (c.asleep && c.burrowed) return drawBurrow(ctx, c, tick, cam, focused);
  // (asleep clinging to a tree trunk, a grown Thrummet sits a little way up it)
  const x0 = c.col * TS - cam.x, footY = c.row * TS - cam.y + 6 - (c.asleep && c.shelter?.kind === "trunk" ? 24 : 0);
  const st = lifeStage(c), sp = speciesOf(c);
  // A buried pupa shows only as a faint glow through the soil (yours too, like a wild one)
  if (hiddenPupa(c)) { drawHalo(ctx, x0, footY - 2, 9, Math.min(1, glowLevel(c, st.id) * 3)); return; }
  const movingNow = Math.hypot(c.dcol, c.drow) > 0.004, fl = FLIERS[c.species];
  // (flipping backward to the water, a Shoalclaw keeps facing you)
  const faceDir = c.mood === "backflip" ? facingOf({ ...c, dcol: -c.dcol, drow: -c.drow }) : facingOf(c);
  const img = (flies(c) && movingNow && fl && creatureSprite(c, st.id, faceDir + "-fly" + (Math.floor(tick / fl.flap) % 2 ? 2 : 1))) || creatureSprite(c, st.id, faceDir);
  const h = 50 * c.dna.size * st.scale * (sp.sizeMul || 1), r = h * 0.3;
  if (focused) { // the creature the Act button would reach
    ctx.globalAlpha = 0.55 + Math.sin(tick * 0.15) * 0.2; ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x0, footY - 1, r * 1.35, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
  const fly = flies(c), sh = img ? groundShadow(img, liesFlat(c)) : null;
  if (!sh) { ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x0, footY - 1, r * 0.95, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  const moving = Math.hypot(c.dcol, c.drow) > 0.004;
  const weak = (c.fullness ?? 1) < 0.15;
  const bob = moving ? Math.round(Math.abs(Math.sin(tick * 0.25 + c.id)) * 1.5) : c.state === "eat" ? Math.round(Math.abs(Math.sin(tick * 0.12)) * 2) : 0;
  // (a flyer on the wing bobs gently up and down above its shadow)
  const hover = fly && moving ? 3 + Math.sin(tick * 0.09 + c.id) * 2.5 : 0;
  // Reacting to you (part 6): push-ups bounce it, a startle leap throws it straight up
  const react = c.mood === "pushups" || c.habit?.kind === "pushups" ? Math.round(Math.abs(Math.sin(tick * 0.5)) * 5) : c.mood === "leap" ? Math.round(Math.sin(Math.PI * Math.max(0, Math.min(1, 1 - ((c.reactUntil ?? tick) - tick) / 16))) * 26) : 0;
  const top = footY - h + (fly ? 0 : bob * (c.state === "eat" ? 1 : -1)) - hover - react, x = x0;
  // Its own silhouette as its shadow, on the ground under it (flying ones: further down, fainter)
  if (sh) { const k = h / 96, gTop = footY - h; ctx.save(); ctx.imageSmoothingEnabled = false; if (fly) ctx.globalAlpha = 0.6;
    ctx.drawImage(sh.cv, Math.round(x - h / 2 + sh.dx * k), Math.round(gTop + (sh.dy + (fly ? 10 : 0)) * k), Math.round(sh.cv.width * k), Math.max(1, Math.round(sh.cv.height * k))); ctx.restore(); }
  drawnAt.set(c.id, { x, top, h, left: Math.round(x - h / 2), frame: frameNo });
  if (img) {
    if (weak) ctx.globalAlpha = 0.75;
    if (c.mood === "dead") { // playing dead: keeled over on its side
      ctx.save(); ctx.translate(Math.round(x), Math.round(footY - h * 0.25)); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -Math.round(h / 2), -Math.round(h / 2), Math.round(h), Math.round(h)); ctx.restore();
    }
    else if (sp.glow) drawGlowing(ctx, img, c.mood === "freeze" ? 0 : glowOf(c, st.id), Math.round(x - h / 2), Math.round(top), Math.round(h), Math.round(h)); // (frozen, its glow goes out)
    else ctx.drawImage(img, Math.round(x - h / 2), Math.round(top), Math.round(h), Math.round(h));
    ctx.globalAlpha = 1;
  } else { ctx.fillStyle = dnaColor(c.dna, 55); ctx.beginPath(); ctx.arc(x, footY - r, r, 0, Math.PI * 2); ctx.fill(); }
  drawRiders(ctx, c, x, top, h, footY, faceDir);
  // Leaf beetles on a Kudzoon (Dec 21): dark specks on its leaves, one per two beetles, creeping a little
  if (c.beetles >= 1) {
    const n = Math.min(20, Math.ceil(c.beetles / 2));
    for (let i = 0; i < n; i++) {
      const a = (c.id * 7 + i * 2.399) % (Math.PI * 2), rr = 0.12 + ((c.id * 13 + i * 37) % 100) / 100 * 0.28, wob = Math.sin(tick * 0.05 + i) * 0.6;
      const bx = Math.round(x + Math.cos(a) * h * rr + wob), by = Math.round(top + h * 0.45 + Math.sin(a) * h * rr * 0.8);
      ctx.fillStyle = "#1f2a12"; ctx.fillRect(bx, by, 2, 2); ctx.fillStyle = "#6b8f2a"; ctx.fillRect(bx, by, 1, 1);
    }
  }
  if (c.asleep) drawZzz(ctx, x + h * 0.22, top + h * 0.3, tick, c.id);
  // Its habit at work (part 7)
  if (c.habit?.kind === "dig") drawFlecks(ctx, x + h * 0.25, footY - 2, tick, "#7a5636");
  else if (c.habit?.kind === "chimney") { drawChimney(ctx, x + 0.35 * TS, footY - 6 + 0.05 * TS, Math.max(0.2, 1 - (c.habit.until - tick) / 300)); drawFlecks(ctx, x + 0.3 * TS, footY - 4, tick, "#6a4c30"); }
  else if (c.habit?.kind === "song") drawNotes(ctx, x, top + h * 0.3, tick);
  else if (c.habit?.kind === "bask") drawBask(ctx, x, top, h, footY, tick, Math.max(0, Math.min(1, (c.habit.until - tick) / 400)));
  // Name under its feet, and a bubble when it's hungry or weak
  // Roaming wild creatures carry no label, for surprise; you see level and sex in the battle
  // (Dec 20: in a crowd, over 60 on screen, only the ones within 4 tiles of you and the one Act would reach
  // show their name; labels and the hunger marks are drawn from a cache rather than as text each frame)
  const label = c.wild && !c.released ? "" : (c.name || "") + (c.sex === "F" ? " ♀" : c.sex === "M" ? " ♂" : "");
  const showName = label && (focused || !crowd.on || Math.hypot(c.col - crowd.col, c.row - crowd.row) < 4);
  if (showName) drawCached(ctx, labelArt(label, focused, ctx), x0, footY + 10);
  if (!c.wild && (weak || (c.fullness ?? 1) < 0.6)) drawCached(ctx, markArt(weak ? "💤" : "🌿", ctx), x + h * 0.32, Math.round(top + h * 0.15 - 6));
}
// The player's sprite (Dec 8, drawn from Corban): 8 directions, standing and a 6-frame walk.
// 64px canvases, the figure 60px tall with its feet on row 62; drawn the old figure's 44px tall.
const PLAYER_DIRS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];
const playerImg = {};
// Which character you play (Dec 9: picked from a menu; each has its own folder under sprites/player/)
export const PLAYER_LOOKS = ["beanie", "pajamas"];
let look = "beanie";
export function setPlayerLook(l) { look = PLAYER_LOOKS.includes(l) ? l : "beanie"; loadLook(look); }
function playerSprite(name, l = look) {
  const key = l + "/" + name;
  let img = playerImg[key];
  if (!img) { img = playerImg[key] = new Image(); img.src = (import.meta.env.BASE_URL || "/") + "sprites/player/" + key + ".png"; }
  return img.complete && img.naturalWidth ? img : null;
}
function loadLook(l) { PLAYER_DIRS.forEach(d => { playerSprite(d, l); playerSprite("walk/" + d, l); playerSprite("light/" + d, l); playerSprite("light/walk/" + d, l); }); }
loadLook(look);
const OLD_DIR = { down: "south", up: "north", left: "west", right: "east" };
let lensAt = null; // where the flashlight's lens was drawn this frame (world pixels)
export function drawPlayer(ctx, p, cam, lit = false) {
  const x = Math.round(p.col * TS - cam.x), footY = Math.round(p.row * TS - cam.y + 6);
  ctx.globalAlpha = 0.25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, footY - 1, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  const dir = p.dir8 || OLD_DIR[p.facing] || "south", k = 44 / 60, S = Math.round(64 * k);
  // (after dark he holds the flashlight: its own standing and walking sprites)
  const pre = lit && playerSprite("light/" + dir) ? "light/" : "";
  const walkImg = p.moveAnim > 0 ? playerSprite(pre + "walk/" + dir) : null, still = playerSprite(pre + dir);
  if (walkImg || still) {
    // (every image has its feet 2 px above its bottom edge; the flashlight walk is 72 px tall for headroom)
    const img = walkImg || still, fh = img.height, top = footY - Math.round((fh - 2) * k), Hs = Math.round(fh * k);
    const f = Math.floor(performance.now() / 120) % 6;
    if (walkImg) ctx.drawImage(walkImg, f * 64, 0, 64, fh, x - S / 2, top, S, Hs); // (120 ms a frame: a step about every 0.36 s)
    else ctx.drawImage(still, x - S / 2, top, S, Hs);
    // (the beam starts at the flashlight's lens in this very frame)
    const LL = LENS[look]?.[dir], L = pre && LL && (walkImg ? LL.walk[f] : LL.idle);
    lensAt = L ? { x: x - S / 2 + L[0] * k + cam.x, y: top + L[1] * k + cam.y, frame: frameNo } : null;
    return;
  }
  const frames = PERSON[p.facing] || PERSON.down;
  const walking = p.moveAnim > 0;
  const fr = walking && Math.sin(p.moveAnim * 2) > 0 ? 1 : 0;
  const bob = walking ? Math.round(Math.abs(Math.sin(p.moveAnim * 2))) : 0;
  ctx.drawImage(frames[fr], x - 16, footY - 44 - bob, 32, 44);
}
// Messages (Dec 20) show in the strip below the screen instead (see MessageStrip in App.jsx); only short
// marks over a creature (♥, ♪, a name called back) still float on the map
export const isMessage = f => !f.kind && typeof f.text === "string" && [...f.text].length > 6;
export function drawFloats(ctx, floats, tick, cam) {
  for (const f of floats) {
    if (isMessage(f)) continue;
    if (f.kind === "tail") { // a dropped Flintback tail, wriggling on the ground for a few seconds
      const age = tick - f.tick; if (age > 100) continue;
      const x = f.col * TS - cam.x, y = f.row * TS - cam.y + 4, w = Math.sin(tick * 0.6) * 3 * (1 - age / 100);
      ctx.save(); ctx.strokeStyle = "#6b5a3a"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.quadraticCurveTo(x - 2, y + w, x + 4, y - w * 0.6); ctx.lineTo(x + 9, y + w * 0.4); ctx.stroke();
      ctx.strokeStyle = "#a08a5a"; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); continue;
    }
    const age = tick - f.tick, a = Math.max(0, 1 - age / 45);
    ctx.globalAlpha = a; ctx.fillStyle = f.color; ctx.font = "bold 12px Georgia"; ctx.textAlign = "center";
    ctx.fillText(f.text, f.col * TS - cam.x, f.row * TS - cam.y - 50 - age * 0.6);
    ctx.globalAlpha = 1; ctx.textAlign = "left";
  }
}
