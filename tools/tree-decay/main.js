// ─── Tree decay tool (Dec 17) ─────────────────────────────────────────────────
// Built from the game's own code (src/grown/decay.js and the tree grower), so what you see here is what the
// grown land will draw. Build: npm run tool:decay → docs/concepts/tree-decay/index.html
import { drawDecay } from "../../src/grown/decay.js";
import { treeArt, ART_W, ART_GY } from "../../src/grown/treeArt.js";

const $ = id => document.getElementById(id);
const cv = $("cv"), ctx = cv.getContext("2d"), strip = $("strip"), sctx = strip.getContext("2d");
const S = { sp: "oak", seed: 7, H: 190, R: 120, base: 60, dead: 0, fell: 12, standing: false, ang: 0, alive: false, hang: false, play: false };
// a neighbour it catches on: how far along the way it falls, how high it catches, and how many years it hangs there
const hangOf = () => S.hang ? { d: S.H * 0.45, h: S.H * 0.55, years: 3 + (S.seed * 7) % 11 } : null;
const lifeOf = () => S.sp === "oak" ? 50 : 30;
const tree = () => ({ sp: S.sp, seed: S.seed, H: S.H, R: S.R, base: S.base, lean: 0, age: 120 });
function grass(c, W, H) { c.fillStyle = "#4b7a37"; c.fillRect(0, 0, W, H); for (let i = 0; i < W * H / 40; i++) { const x = (i * 7919) % W, y = (i * 104729) % H; c.fillStyle = i % 3 ? "#456f33" : "#55853e"; c.fillRect(x, y, 2, 1); } }
function opts(dead) { const fell = S.standing ? null : S.alive ? 0 : S.fell; return { dead, fell, ang: S.ang * Math.PI / 180, roots: S.alive, leafy: S.alive, life: lifeOf(), hang: hangOf() }; }
function draw() {
  const W = cv.width, H = cv.height; ctx.imageSmoothingEnabled = false; grass(ctx, W, H);
  let bx = W / 2, by = H * 0.85;
  const yrsLeft = S.standing ? null : (S.alive ? 0 : S.fell) + lifeOf();
  if (yrsLeft != null && S.dead >= yrsLeft) { $("what").textContent = "Gone: rotted into the soil."; }
  else {
    const a = drawDecay(tree(), opts(S.dead));
    const lyingNow = !S.standing && S.dead >= (S.alive ? 0 : S.fell);
    if (lyingNow) { bx = W / 2 + a.ox - a.cv.width / 2; by = H / 2 + a.oy - a.cv.height / 2; }
    // the neighbour it catches on, drawn in its place (behind or in front, by where it stands)
    const hg = hangOf(), nb = hg ? treeArt({ sp: "oak", seed: S.seed + 101, H: 200, R: 110, base: 70, lean: 0, age: 120, dead: 0 }) : null;
    const nx = bx + Math.cos(S.ang * Math.PI / 180) * (hg?.d || 0), ny = by + Math.sin(S.ang * Math.PI / 180) * (hg?.d || 0);
    if (nb && ny <= by) ctx.drawImage(nb.cv, Math.round(nx - ART_W / 2), Math.round(ny - ART_GY));
    ctx.drawImage(a.cv, Math.round(bx - a.ox), Math.round(by - a.oy));
    if (nb && ny > by) ctx.drawImage(nb.cv, Math.round(nx - ART_W / 2), Math.round(ny - ART_GY));
    S.lean = a.lean;
    const lying = !S.standing && S.dead >= (S.alive ? 0 : S.fell);
    $("what").textContent = lying ? `Down ${S.dead - (S.alive ? 0 : S.fell)} years, ${S.lean >= 89 ? "flat on the ground" : S.hang && S.dead - (S.alive ? 0 : S.fell) < hangOf().years ? `hung in a neighbour, leaning ${S.lean}°` : `propped on its limbs, ${S.lean}° over`} (a ${S.sp} log lasts about ${lifeOf()})` : S.alive && !S.standing ? "Blown over" : `Standing dead ${S.dead} years${S.standing ? "" : ` (falls at ${S.fell})`}`;
  }
  // the living tree, for comparison, small at the left
  const live = treeArt({ ...tree(), dead: 0 });
  ctx.globalAlpha = 0.9; ctx.drawImage(live.cv, 8 - 40, H - ART_GY * 1 - 10); ctx.globalAlpha = 1;
  ctx.fillStyle = "#e8edd8"; ctx.font = "12px system-ui"; ctx.fillText("alive", 60, H - 4);
  drawStrip();
}
function drawStrip() {
  const W = strip.width, H = strip.height, steps = S.standing ? [0, 2, 5, 10, 20, 30] : S.alive ? [0, 1, 3, 10, 20, 35] : [0, 3, S.fell, S.fell + 5, S.fell + 15, S.fell + Math.round(lifeOf() * 0.8)];
  grass(sctx, W, H); const cw = W / steps.length;
  steps.forEach((yr, k) => {
    const a = drawDecay(tree(), opts(yr)), sc = Math.min(1, (cw - 8) / a.cv.width, (H - 24) / a.cv.height);
    sctx.imageSmoothingEnabled = false; const lyingK = !S.standing && yr >= (S.alive ? 0 : S.fell);
    const dx = lyingK ? k * cw + cw / 2 - a.cv.width * sc / 2 : k * cw + cw / 2 - a.ox * sc, dy = lyingK ? H / 2 - a.cv.height * sc / 2 - 8 : H - 26 - a.oy * sc;
    sctx.drawImage(a.cv, Math.round(dx), Math.round(dy), Math.round(a.cv.width * sc), Math.round(a.cv.height * sc));
    sctx.fillStyle = "#e8edd8"; sctx.font = "12px system-ui"; sctx.fillText(`${yr} yr${yr === 1 ? "" : "s"}`, k * cw + 8, H - 6);
  });
}
const bind = (id, k, f = Number) => { const e = $(id); e.oninput = () => { S[k] = e.type === "checkbox" ? e.checked : f(e.value); const o = $(id + "v"); if (o) o.textContent = e.value; draw(); }; };
bind("seed", "seed"); bind("H", "H"); bind("R", "R"); bind("base", "base"); bind("dead", "dead"); bind("fell", "fell"); bind("ang", "ang"); bind("standing", "standing"); bind("alive", "alive"); bind("hang", "hang");
$("sp").onchange = e => { S.sp = e.target.value; if (S.sp === "pine") { S.H = 230; S.R = 50; S.base = 140; } else { S.H = 190; S.R = 120; S.base = 60; } for (const k of ["H", "R", "base"]) { $(k).value = S[k]; $(k + "v").textContent = S[k]; } draw(); };
$("play").onclick = () => { S.play = !S.play; $("play").setAttribute("aria-pressed", S.play); $("play").textContent = S.play ? "Pause" : "Play the years"; };
setInterval(() => { if (!S.play) return; S.dead = (S.dead + 1) % 90; $("dead").value = S.dead; $("deadv").textContent = S.dead; draw(); }, 350);
window.__decay = { S, draw };
draw();
