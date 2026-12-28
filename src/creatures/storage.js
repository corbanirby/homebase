// Storing a creature in its pod on the mother plant (decided Dec 21, Corban).
// Safe from hunters, fights and weather, and not simulated or drawn on the land. It still ages (and
// grows up), heals slowly, but doesn't eat, get hungry or breed, and its bond stays as it is. It can die
// of old age in its pod. The mother plant holds any number. Stored creatures live in state.stored.
import { uniqueNames } from "./resident.js";
import { stepMortality, applyDeaths, OLD_AGE_FROM } from "./death.js";
import { lifeStage } from "./species.jsx";
import { canHeal } from "../battle/statuses.js";

const HOUR = 3600000;
export const STORED_HEAL_MS = 6 * HOUR;   // from nothing to full: twice as slow as resting out on the land

export const isVeryOld = c => c.age / c.maxAge >= OLD_AGE_FROM - 0.03;

export function storeCreature(state, id) {
  const c = state.creatures.find(x => x.id === id);
  if (!c || c.isEgg) return state;
  const { targetId, path, perch, air, carriedBy, ...keep } = c;
  return {
    ...state,
    creatures: state.creatures.filter(x => x.id !== id).map(x => x.targetId === id ? { ...x, targetId: null, path: null } : x),
    stored: [...(state.stored || []), { ...keep, storedAt: state.clock || 0, state: "wander" }],
    vine: (state.vine || []).filter(v => v !== id), pack: (state.pack || []).filter(v => v !== id),
  };
}

// Back out onto the land, at `at` (by the mother plant)
export function takeOut(state, id, at) {
  const c = (state.stored || []).find(x => x.id === id);
  if (!c) return state;
  const { storedAt, ...back } = c;
  return { ...state, stored: state.stored.filter(x => x.id !== id), creatures: uniqueNames([...state.creatures, { ...back, col: at.col + (Math.random() - 0.5) * 0.8, row: at.row, dcol: 0, drow: 1, targetId: null, path: null, state: "wander" }]) };
}

// Time passing for the stored: ageing, slow healing, dying of old age. Returns { state, lines }.
export function stepStored(state, ms) {
  const stored = state.stored || [];
  if (!stored.length || ms <= 0) return { state, lines: [] };
  const aged = stored.map(c0 => {
    const c = { ...c0, age: c0.age + ms };
    c.stageId = lifeStage(c).id;
    if (c.hp < 1 && canHeal(c)) c.hp = Math.min(1, c.hp + ms / STORED_HEAL_MS);
    return c;
  });
  // only old age can take it: no hunger (it isn't hungry), and its bond doesn't drift from neglect
  const { alive, died } = stepMortality(aged.map(c => ({ ...c, fullness: Math.max(0.01, c.fullness ?? 1) })), ms, { hungerCounted: true });
  const keep = new Map(aged.map(c => [c.id, c]));
  const stillStored = alive.map(c => ({ ...c, fullness: keep.get(c.id).fullness, idleMs: keep.get(c.id).idleMs, neglectWeeks: keep.get(c.id).neglectWeeks, bond: keep.get(c.id).bond, starving: 0, starveHrs: 0 }));
  const old = died.filter(d => d.cause === "old age");
  if (!old.length) return { state: { ...state, stored: stillStored }, lines: [] };
  // applyDeaths works on state.creatures: run it with the stored ones standing in for them (no remains in a pod)
  const r = applyDeaths({ ...state, creatures: [...stillStored, ...old.map(d => d.c)] }, old, state.clock || 0, { leaveRemains: false });
  return {
    state: { ...r.state, creatures: state.creatures.map(c => old.some(d => d.c.id === c.mateId) ? { ...c, mateId: null, court: 0 } : c), stored: r.state.creatures },
    lines: r.lines.map(l => l.replace(" died of old age", " died of old age in its pod on the mother plant")),
  };
}
