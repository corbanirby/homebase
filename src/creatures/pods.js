import { newId } from "../engine/ids.js";
import { SPECIES } from "./species.jsx";
import { PLANT_SPECIES, fitOf } from "../plants/plants.js";

// ─── Pods ───────────────────────────────────────────────────────────────────
// A pod is a creature's own small world. Every creature you carry has one; empty
// pods are what you catch with, and they don't take space in your bag. Since Nov 29
// there's just one kind of pod (no sizes or lands); catch odds come from the creature.
export const POD_FOOD_MAX = 3;
export const podName = () => "Pod";
// (size and land arguments are ignored; kept so older callers work)
export const makePod = (_size, _biome, creatureId = null) => ({ id: newId(), creatureId, food: 0 });
export const podFit = () => 1;
export const fitLabel = () => "";
export const bestPod = pods => pods.find(p => p.creatureId == null) || null;
// Picking a ripe pod plant: more pods from a plant in a better spot (1 to 3), then it regrows them
export function podsFromPlant(plant, cell) {
  const fit = fitOf(plant.species, cell);
  const n = fit >= 0.8 ? 3 : fit >= 0.45 ? 2 : 1;
  return Array.from({ length: n }, () => makePod());
}
// New homebases (and older saves) start with a pod for each creature and 9 empty pods
export function starterPods(creatures) {
  const pods = [];
  const owned = creatures.filter(c => !c.isEgg).map(c => { const p = makePod(null, null, c.id); pods.push(p); return { ...c, podId: p.id }; });
  for (let i = 0; i < 9; i++) pods.push(makePod());
  return { pods, creatures: owned };
}
// Older saves: separate pod seeds become empty pods; pods lose their size and land; planted
// pod plants of any old kind become the one pod plant.
const OLD_SEEDS = ["podsmall", "podmedium", "podlarge"];
export function podSeedsToPods(state) {
  const seeds = { ...(state.seeds || {}) }, pods = [...(state.pods || [])];
  let changed = false;
  for (const id of OLD_SEEDS) {
    if (seeds[id] == null) continue;
    for (let i = 0; i < seeds[id]; i++) pods.push(makePod());
    delete seeds[id]; changed = true;
  }
  const st = changed ? { ...state, seeds, pods } : state;
  if (st.podV >= 1) return st;
  return {
    ...st, podV: 1,
    pods: (st.pods || []).map(({ size, biome, ...p }) => p),
    plants: (st.plants || []).map(pl => PLANT_SPECIES[pl.species]?.pod && pl.species !== "pod" ? { ...pl, species: "pod" } : pl),
  };
}
