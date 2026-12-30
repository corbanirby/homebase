// (Dec 29, Corban: hungry Scuffinch standing still) What a creature is doing right now, and why, for its card
import { PLANT_SPECIES } from "../plants/plants.js";
import { HUNGRY_AT } from "../creatures/resident.js";
import { familyGoal, waitsToBeFed } from "../sim/family.js";

const foodName = (id, s) => {
  if (id == null) return "food";
  const t = String(id);
  if (t.startsWith("kb:")) { const k = (s.creatures || []).find(c => String(c.id) === t.slice(3)); return `leaf beetles on ${k?.name || "a Kudzoon"}`; }
  if (t.startsWith("fl:")) { const r = (s.creatures || []).find(c => String(c.id) === t.slice(3)); return `bugs ${r?.name || "a Ramtarug"} stirs up`; }
  if (t.startsWith("cr:")) return "bugs in the ground";
  if (t.startsWith("ts:") || t.includes("sap")) return "tree sap";
  if (t.startsWith("ac:")) return "acorns under an oak";
  const p = (s.plants || []).find(q => q.id === id); if (p) return (PLANT_SPECIES[p.species]?.name || p.species).toLowerCase();
  if ((s.remains || []).some(r => r.id === id)) return "remains";
  return "food";
};
const tilesTo = (c, id, s) => {
  const p = (s.plants || []).find(q => q.id === id) || (s.remains || []).find(r => r.id === id);
  return p ? Math.round(Math.hypot(p.col - c.col, p.row - c.row)) : null;
};

export function doingText(c, s) {
  if (!c || c.isEgg || !s) return null;
  const clock = s.clock ?? 0, hungry = (c.fullness ?? 1) < HUNGRY_AT, bits = [];
  if (c.asleep) bits.push(c.perch ? "Asleep up a tree" : "Asleep");
  else if (c.air) bits.push("Flying");
  else if (c.perch) bits.push(hungry ? "Up a tree (coming down to eat)" : "Up a tree");
  else if (c.habit) bits.push({ song: "Singing", dig: "Digging", chimney: "Building a mud chimney", pushups: "Doing push-ups", howl: "Howling", bask: "Basking" }[c.habit.kind] || "Busy");
  else if (c.state === "eat") bits.push(`Eating ${foodName(c.targetId, s)}${(c.leanUntil ?? -Infinity) > clock && (c.fullness ?? 1) < 0.5 ? " (lean times)" : ""}`);
  else if (c.state === "seek") { const d = tilesTo(c, c.targetId, s); bits.push(`Going to eat ${foodName(c.targetId, s)}${d == null ? "" : d < 1 ? " (right there)" : ` (${d} tile${d === 1 ? "" : "s"})`}${(c.stall || 0) > 5 ? ", blocked" : ""}`); }
  else if (c.state === "hunt" || c.stalk) bits.push("Hunting");
  else if (c.waitFor && c.waitFor.until > clock) bits.push("Waiting its turn at the remains");
  else if (c.forageTo && (c.forageUntil ?? 0) > clock) bits.push(`Searching for food${c.checked?.length ? ` (${c.checked.length} empty spots checked)` : ""}`);
  else {
    // what's keeping it (family comes first while it idles)
    const byId = new Map((s.creatures || []).map(o => [o.id, o]));
    let fg = null; try { fg = familyGoal(c, s.creatures || [], byId, clock); } catch { /* */ }
    const fam = fg && { guard: "Sitting by its eggs", bring: `Bringing food to ${byId.get(c.bring)?.name || "its young"}`, follow: "Following its mother", drift: "Staying near its mother",
      defend: "Defending a youngster from a hunter", herd: "Keeping up with the herd", chased: "Being chased off", greet: "Coming to greet you" }[fg.why];
    if (fam) bits.push(fam + (hungry ? " (hungry)" : ""));
    else if (hungry) {
      let waits = false; try { waits = waitsToBeFed(c, s.creatures || [], byId, clock); } catch { /* */ }
      const ls = c.lastSearch, ago = ls ? Math.round((clock - ls.at) / 1000) : null;
      bits.push(waits ? "Waiting to be fed" : c.noSearch ? `Hungry, but ${c.noSearch}`
        : `Hungry, about to look for food (${ago == null ? "hasn't looked yet" : `last looked ${ago < 60 ? ago + " s" : Math.round(ago / 60) + " min"} ago: ${ls.found ? "found " + foodName(isNaN(+ls.found) ? ls.found : +ls.found, s) : "found nothing"}`})`);
    }
    else bits.push(c.spot ? "At its favourite spot" : "Wandering");
  }
  const off = Object.values(c.backOffs || {}).filter(v => v > clock).length;
  if (off) bits.push(`keeping away from ${off} food spot${off > 1 ? "s" : ""} it lost or was chased off`);
  if ((c.hp ?? 1) < 0.6 && !c.asleep) bits.push("hurt, so it won't fight for food");
  if ((c.leanUntil ?? -Infinity) > clock) bits.push("living on lean food, so not breeding");
  return bits.join(" · ");
}
