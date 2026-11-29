// ─── Levels and experience (decided November 20) ─────────────────────────────
// Level is a counter that only goes up. `xp` is the progress toward the next level.
// Each level costs about (1 + level/4) wins against an evenly matched foe (Nov 29: was 2 + level/5,
// eased so the first levels come quicker; the two meet around level 20), times the
// species' growth group and the creature's XP-rate gene (0.85–1.15).
// Young creatures earn bonus XP per win (see STAGE_XP_BONUS).
import { SPECIES, lifeStage } from "./species.jsx";

export const GROWTH = { fast: 0.75, medium: 1, slow: 1.3, veryslow: 1.6 };
// The one tuning number: how many even wins a level costs (raise or lower to speed everything up or down)
export const winsPerLevel = L => 1 + L / 4;
const oldWinsPerLevel = L => 2 + L / 5;
export const xpRateOf = c => Math.max(0.7, Math.min(1.3, c.dna?.xpRate ?? 1));
export const growthOf = c => GROWTH[SPECIES[c.species]?.growth] ?? 1;
// Nov 29: the young learn fastest. Bonus XP by life stage on every win (baby 2×, adolescent 1.5×,
// adult normal, elder 80%); the level curve itself is the same at every stage
export const STAGE_XP_BONUS = { baby: 2, adolescent: 1.5, adult: 1, elder: 0.8 };
export const xpBonusOf = c => { if (c.isEgg) return 1; try { return STAGE_XP_BONUS[lifeStage(c)?.id] ?? 1; } catch { return 1; } };
export const withBonus = (c, xp) => Math.max(1, Math.round(xp * xpBonusOf(c)));
// XP a win pays against a foe of this strength
export const winXp = strength => 20 + 8 * strength;
export function xpToNext(c, L = c.level || 1) {
  return Math.max(1, Math.floor(winXp(L) * winsPerLevel(L) * growthOf(c) * xpRateOf(c)));
}
// Add experience: levels up as many times as it covers
export function addXp(c, gained) {
  let level = c.level || 1, xp = (c.xp || 0) + gained, need = xpToNext(c, level);
  while (xp >= need) { xp -= need; level++; need = xpToNext(c, level); }
  return { level, xp: Math.floor(xp) };
}
// Strength: the level an average adult with average genes would need for this stat total
// (an average adult's six stats add up to about 40 + 21.5 × level)
export function strengthOf(b) {
  const total = (b.maxHp || 0) + (b.atk || 0) + (b.def || 0) + (b.ele || 0) + (b.res || 0) + (b.spd || 0);
  return Math.max(1, (total - 40) / 21.5);
}
// XP for beating a foe: from its real strength only (split evenly among those that fought).
// The level curve does the rest: weak foes pay little to a strong creature, strong foes a lot to a young one.
export function xpForWin(foe) {
  return Math.max(1, Math.round(winXp(strengthOf(foe))));
}
// Saves from before November 20: xp was a running total at 100 × the old XP-rate gene (0.5–1.5) per level.
// Keep the level and how far it was into it; squeeze the XP-rate gene into 0.85–1.15.
const squeeze = v => (v == null ? v : 1 + (v - 1) * 0.3);
export function migrateLeveling(c) {
  // Creatures made after Nov 20 weren't always stamped with levelV; their xp is progress within the
  // level (small), while the old running total was at least ~50 per level gained
  if (c.levelV == null && !c.isEgg && (c.level || 1) > 1 && (c.xp || 0) < ((c.level || 1) - 1) * 40) c = { ...c, levelV: 2 };
  if (c.levelV === 2) {
    // Nov 29: keep how far it was into its level under the new, quicker curve
    if (c.isEgg) return { ...c, levelV: 3 };
    const L = c.level || 1, oldNeed = Math.max(1, Math.floor(winXp(L) * oldWinsPerLevel(L) * growthOf(c) * xpRateOf(c)));
    const frac = Math.max(0, Math.min(0.99, (c.xp || 0) / oldNeed));
    return { ...c, levelV: 3, xp: Math.floor(frac * xpToNext(c, L)) };
  }
  if (c.levelV >= 3) return c;
  const out = { ...c, levelV: 3 };
  if (c.dna) out.dna = { ...c.dna, xpRate: squeeze(c.dna.xpRate) };
  if (c.genome?.xpRate) out.genome = { ...c.genome, xpRate: c.genome.xpRate.map(squeeze) };
  if (!c.isEgg) {
    const oldNeed = Math.max(1, Math.floor(100 * (c.dna?.xpRate ?? 1))), lv = c.level || 1;
    const frac = Math.max(0, Math.min(0.99, ((c.xp || 0) - (lv - 1) * oldNeed) / oldNeed));
    out.xp = Math.floor(frac * xpToNext(out, lv));
  }
  return out;
}
