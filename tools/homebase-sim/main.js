// The Homebase simulator: a homebase run fast from the game's own code, to see what happens to its
// creatures over days and weeks. Each step is the game's own "while you were away" catch-up (plants
// grow, creatures age, get hungry, eat, court, lay, hatch and die), with the land growing as in the game.
import { makeLand, ensureLandDoor, deriveMap, growLand } from "../../src/world/land.js";
import { isPassable } from "../../src/world/tiles.js";
import { startingPlants, plantEffects, makeSeedling, fitOf } from "../../src/plants/plants.js";
import { seedCritters } from "../../src/sim/critters.js";
import { makeResident, raiseToLevel, pickName, STARTER_LEVEL, WEAK_AT } from "../../src/creatures/resident.js";
import { catchUp } from "../../src/engine/time.js";
import { SPECIES, stageEnds, lifeStage } from "../../src/creatures/species.jsx";
import { CROWD } from "../../src/creatures/breeding.js";

const HOUR = 3600000, DAY = 24 * HOUR;
const $ = id => document.getElementById(id);
const SP = Object.keys(SPECIES);
const COL = ["#f472b6", "#f59e0b", "#38bdf8", "#a3e635", "#a78bfa", "#ef4444", "#fde047", "#2dd4bf", "#fb923c", "#cbd5e1", "#4ade80", "#e879f9"];
const colOf = sp => COL[SP.indexOf(sp) % COL.length];
const nameOf = sp => SPECIES[sp].name || sp;

// ---- settings ----
const PLANTS = [["oak", "Oaks"], ["pine", "Pines"], ["wildflower", "Wildflowers"], ["kudzu", "Kudzu"], ["algae", "Algae"]];
const S = { start: { ramtarug: 2 }, plant: { oak: 0, pine: 0, wildflower: 0, kudzu: 0, algae: 0 }, runs: 3, speed: 4, crowdOn: true, crowdFree: 20, crowdFull: 4, wet: 42, warm: 65 };

// ---- a run ----
function newRun() {
  const land = ensureLandDoor(makeLand({ temp: S.warm / 100, wet: S.wet / 100 }));
  const map = deriveMap(land);
  const open = []; for (let r = 2; r < map.length - 2; r++) for (let c = 2; c < map[0].length - 2; c++) if (isPassable(map, c, r)) open.push([c, r]);
  const creatures = [];
  for (const sp of SP) {
    const n = S.start[sp] || 0;
    for (let k = 0; k < n; k++) {
      const [c, r] = open[Math.floor(Math.random() * open.length)];
      let cr = makeResident({ col: c + 0.5, row: r + 0.5, sex: k % 2 ? "M" : "F", name: pickName(creatures.map(x => x.name)), species: sp, clock: 0 });
      cr.age = cr.maxAge * ((stageEnds(cr)[1] || 0.3) + 0.01); cr.stageId = lifeStage(cr).id; cr.bornAt = -cr.age;
      cr = raiseToLevel(cr, STARTER_LEVEL);
      creatures.push(cr);
    }
  }
  // What's planted (Dec 21): grown plants on the spots that suit each best, on top of what a new homebase starts with
  const plants = startingPlants(land), taken = new Set(plants.map(p => Math.floor(p.col) + "," + Math.floor(p.row)));
  for (const [id] of PLANTS) {
    const n = S.plant[id] || 0; if (!n) continue;
    const spots = [];
    for (let r = 1; r < land.cells.length - 1; r++) for (let c = 1; c < land.cells[0].length - 1; c++) { const f = fitOf(id, land.cells[r][c]); if (f > 0.3 && !taken.has(c + "," + r)) spots.push([c, r, f + Math.random() * 0.3]); }
    spots.sort((a, b) => b[2] - a[2]);
    for (const [c, r] of spots.slice(0, n)) { plants.push(makeSeedling(id, c, r, 3)); taken.add(c + "," + r); }
  }
  const state = { creatures, plants, critters: seedCritters(land), vine: [], pack: [], holding: [], trip: null, remembered: [], remains: [], clock: 0 };
  return { land, state, hours: 0, hist: [snap(state, 0, { hunger: 0, "old age": 0, hunted: 0, other: 0 }, 0)], seen: new Set(creatures.map(c => c.id)) };
}
function snap(state, day, deaths, born) {
  const counts = {}; let eggs = 0, weak = 0;
  for (const c of state.creatures) { if (c.isEgg) { eggs++; continue; } counts[c.species] = (counts[c.species] || 0) + 1; if ((c.fullness ?? 1) < WEAK_AT) weak++; }
  const food = state.plants.filter(p => !p.dead && p.stage >= 2).length;
  return { day, counts, eggs, weak, food, deaths, born, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}
const SIM_START = new Date(2026, 5, 1, 6, 0, 0).getTime();
const STEP_H = 6;   // hours per step; four steps make a day, and a point on the charts
function stepRun(run) {
  const ms = STEP_H * HOUR;
  growLand(run.land, ms, plantEffects(run.state.plants));
  const before = run.state.remembered.length;
  // (its own clock: day 0 starts at 6 in the morning, so night and day come round as in the game)
  run.state = catchUp(run.state, run.land, ms, SIM_START + (run.hours + STEP_H) * HOUR).state;
  run.hours += STEP_H;
  const acc = run.acc || (run.acc = { hunger: 0, "old age": 0, hunted: 0, other: 0, born: 0 });
  for (const r of run.state.remembered.slice(before)) { const k = ["hunger", "old age", "hunted"].includes(r.cause) ? r.cause : "other"; acc[k]++; }
  for (const c of run.state.creatures) if (!run.seen.has(c.id) && !c.isEgg) { run.seen.add(c.id); acc.born++; }
  // (the dead are only kept for their causes here: the list would otherwise grow without end)
  if (run.state.remembered.length > 400) run.state = { ...run.state, remembered: run.state.remembered.slice(-200) };
  if (run.hours % 24 === 0) {
    run.hist.push(snap(run.state, run.hours / 24, { hunger: acc.hunger, "old age": acc["old age"], hunted: acc.hunted, other: acc.other }, acc.born));
    run.acc = null;
  }
}

// ---- the page ----
let runs = [], playing = false, lastT = 0, owed = 0;
function restart() {
  CROWD.on = S.crowdOn; CROWD.free = 1 / S.crowdFree; CROWD.full = 1 / S.crowdFull;
  runs = Array.from({ length: S.runs }, newRun);
  draw();
}
function loop(t) {
  if (!playing) return;
  if (!lastT) lastT = t;
  owed = Math.min(owed + (t - lastT) / 1000 * S.speed * (24 / STEP_H), 40); lastT = t;
  const t0 = performance.now();
  while (owed >= 1 && performance.now() - t0 < 40) { for (const r of runs) stepRun(r); owed--; }
  draw();
  requestAnimationFrame(loop);
}
function setPlaying(v) { playing = v; $("play").textContent = v ? "Pause" : "Play"; $("play").setAttribute("aria-pressed", v); if (v) { lastT = 0; requestAnimationFrame(loop); } }

// ---- charts ----
function chart(cv, series, { yMax = null, label = "" } = {}) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const L = 40, R = 10, T = 10, B = 24, days = Math.max(1, ...runs.map(r => r.hist.length - 1));
  let top = yMax ?? 1; for (const s of series) for (const pts of s.runs) for (const v of pts) top = Math.max(top, v);
  const ys = niceStep(top / 4, [1, 2, 5]); top = Math.max(ys, Math.ceil(top / ys) * ys);
  const X = d => L + (W - L - R) * d / days, Y = v => T + (H - T - B) * (1 - v / top);
  g.strokeStyle = "rgba(232,237,216,0.12)"; g.fillStyle = "#a9b596"; g.font = "11px system-ui"; g.lineWidth = 1;
  for (let v = 0; v <= top + 1e-9; v += ys) { const y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.textAlign = "right"; g.fillText(Math.round(v), L - 6, y + 4); }
  const step = niceStep(days / 8, [1, 2, 5, 7, 10, 14, 20, 30, 50, 100, 200, 500]); g.textAlign = "center";
  for (let d = 0; d <= days; d += step) { if (d && X(days) - X(d) < 72 && d !== days) continue; g.textAlign = X(d) > W - R - 24 ? "right" : d === 0 ? "left" : "center"; g.fillText("day " + d, Math.min(X(d), W - R), H - 6); }
  for (const s of series) {
    const many = s.runs.length > 1;
    for (const pts of s.runs) { line(g, pts, X, Y, s.color, many ? 0.35 : 1, many ? 1 : 2); }
    if (many) { const n = Math.max(...s.runs.map(p => p.length)), mean = []; for (let i = 0; i < n; i++) { let a = 0, k = 0; for (const p of s.runs) if (i < p.length) { a += p[i]; k++; } mean.push(a / k); } line(g, mean, X, Y, s.color, 1, 2.5); }
  }
}
function line(g, pts, X, Y, color, alpha, w) { if (pts.length < 2) return; g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke(); g.globalAlpha = 1; }
// the smallest 'round' step at least v: from the list, times a power of ten when the list is 1, 2, 5
const niceStep = (v, list) => { if (list.length === 3) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1e-9)))); for (const m of [1, 2, 5, 10]) if (m * p >= v) return Math.max(1, m * p); } for (const x of list) if (x >= v) return x; return list[list.length - 1]; };

function draw() {
  const present = SP.filter(sp => runs.some(r => r.hist.some(h => h.counts[sp])));
  chart($("pop"), present.map(sp => ({ color: colOf(sp), runs: runs.map(r => r.hist.map(h => h.counts[sp] || 0)) })));
  chart($("life"), [
    { color: "#86efac", runs: runs.map(r => r.hist.map(h => h.born)) },
    { color: "#f87171", runs: runs.map(r => r.hist.map(h => h.deaths.hunger)) },
    { color: "#cbd5e1", runs: runs.map(r => r.hist.map(h => h.deaths["old age"])) },
    { color: "#fb923c", runs: runs.map(r => r.hist.map(h => h.deaths.hunted || 0)) },
    { color: "#facc15", runs: runs.map(r => r.hist.map(h => h.weak)) },
  ]);
  chart($("food"), [{ color: "#a3e635", runs: runs.map(r => r.hist.map(h => h.food)) }, { color: "#e8edd8", runs: runs.map(r => r.hist.map(h => h.eggs)) }]);
  $("popKey").innerHTML = present.map(sp => `<span><i style="background:${colOf(sp)}"></i>${nameOf(sp)}</span>`).join("") || "<span>No creatures</span>";
  const last = runs.map(r => r.hist[r.hist.length - 1]), day = Math.min(...runs.map(r => r.hours)) / 24;
  const avg = f => Math.round(last.reduce((a, h) => a + f(h), 0) / last.length);
  $("stat").textContent = `Day ${Math.floor(day)} · ${avg(h => h.total)} creatures · ${avg(h => h.eggs)} eggs · ${avg(h => h.weak)} weak from hunger · ${avg(h => h.food)} food plants` + (runs.length > 1 ? ` (average of ${runs.length} runs)` : "");
}

// ---- controls ----
function build() {
  $("plants").innerHTML = PLANTS.map(([id, nm]) => `<label>${nm} <input type="number" min="0" max="80" step="1" id="p_${id}" value="${S.plant[id] || 0}"></label>`).join("");
  for (const [id] of PLANTS) $("p_" + id).onchange = e => { S.plant[id] = Math.max(0, Math.min(80, Math.round(+e.target.value || 0))); };
  $("species").innerHTML = SP.map(sp => `<label><i style="background:${colOf(sp)}"></i>${nameOf(sp)} <input type="number" min="0" max="60" step="1" id="n_${sp}" value="${S.start[sp] || 0}"></label>`).join("");
  for (const sp of SP) $("n_" + sp).onchange = e => { S.start[sp] = Math.max(0, Math.min(60, Math.round(+e.target.value || 0))); };
  const num = (id, key, lo, hi) => { const el = $(id); el.value = S[key]; el.onchange = () => { S[key] = Math.max(lo, Math.min(hi, +el.value || lo)); el.value = S[key]; }; };
  num("runs", "runs", 1, 6); num("crowdFree", "crowdFree", 2, 100); num("crowdFull", "crowdFull", 1, 50);
  const rng = (id, key, out, fmt) => { const el = $(id); el.value = S[key]; const show = () => $(out).textContent = fmt(S[key]); show(); el.oninput = () => { S[key] = +el.value; show(); }; };
  rng("speed", "speed", "speedV", v => v + " days a second"); rng("wet", "wet", "wetV", v => v + "%"); rng("warm", "warm", "warmV", v => v + "%");
  $("crowdOn").checked = S.crowdOn; $("crowdOn").onchange = e => { S.crowdOn = e.target.checked; };
  $("restart").onclick = () => { setPlaying(false); restart(); };
  $("play").onclick = () => setPlaying(!playing);
  $("day").onclick = () => { setPlaying(false); for (let k = 0; k < 24 / STEP_H; k++) for (const r of runs) stepRun(r); draw(); };
  $("preset").onchange = e => { const v = e.target.value; if (!v) return; S.start = PRESETS[v](); for (const sp of SP) $("n_" + sp).value = S.start[sp] || 0; e.target.value = ""; };
  window.addEventListener("resize", draw);
}
const PRESETS = {
  starter: () => ({ ramtarug: 2 }),
  mixed: () => Object.fromEntries(SP.filter(sp => sp !== "duskhowl").map(sp => [sp, 2])),
  busy: () => Object.fromEntries(SP.map(sp => [sp, sp === "duskhowl" ? 0 : 20])),
  chain: () => Object.fromEntries(SP.map(sp => [sp, sp === "duskhowl" ? 2 : 6])),
};
build(); restart();
window.__sim = { S, get runs() { return runs; }, stepRun, restart, draw };
