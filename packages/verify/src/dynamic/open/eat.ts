/**
 * Eating (V1 needs), as a person watching the hunger bar would:
 *
 * - Hungry (below EAT_BELOW): eat the most filling food held that the mission does not
 *   need. Food the rest of the mission uses (a stage's item, a recipe's input, the food
 *   an animal is tamed with) is kept, unless the bar is nearly empty.
 * - Nearly empty with nothing to eat: hunt an animal that drops food (`starvingFood`
 *   names the food; the bot hunts with `wildSource`).
 *
 * Needs never kill (health stops at NEEDS.floorPct), but a bot that never eats walks into
 * every fight at a tenth of its health. Reads only the needs bar and the inventory.
 */
import type { GameSpec, Item, SimState } from "@gen/spec";

/** Eat below this share of the hunger bar. */
export const EAT_BELOW = 0.35;
/** Below this share, food the mission needs is eaten too, and with none held the bot hunts. */
export const STARVING = 0.12;

/** Items the rest of this quest uses: stage items, recipe inputs of what it crafts, tame food. */
export function keptFoods(spec: GameSpec, st: SimState, quest: string): Set<string> {
  const keep = new Set<string>();
  const q = st.quests.find((x) => x.id === quest && x.state === "active");
  const def = spec.quests.find((x) => x.id === quest);
  if (!q || !def) return keep;
  for (const s of def.stages.slice(q.stage)) {
    const o = s.objective;
    if (o.ref) keep.add(o.ref);
    if (o.type === "craft") for (const r of spec.recipes ?? []) if (r.item === o.ref) for (const i of r.inputs) keep.add(i.item);
    if (o.type === "tame") for (const c of spec.creatures ?? []) if (c.id === o.ref || !o.ref) if (c.food) keep.add(c.food);
  }
  return keep;
}

const foods = (spec: GameSpec): Item[] => spec.items.filter((i) => i.kind === "food");

/** The food to eat now, or null. */
export function eatChoice(spec: GameSpec, st: SimState, quest: string): string | null {
  const h = st.open?.needs?.hunger;
  if (h === undefined || h >= EAT_BELOW || st.mode !== "playing") return null;
  const inv = st.player.inventory;
  const keep = keptFoods(spec, st, quest);
  const held = foods(spec).filter((f) => (inv[f.id] ?? 0) > 0).sort((a, b) => b.n - a.n);
  const free = held.find((f) => !keep.has(f.id));
  if (free) return free.id;
  return h < STARVING ? held[0]?.id ?? null : null;
}

/** Starving with nothing to eat: the food to hunt for (dropped by a land animal), or null. */
export function starvingFood(spec: GameSpec, st: SimState): string | null {
  const h = st.open?.needs?.hunger;
  if (h === undefined || h >= STARVING || st.boss) return null;
  const inv = st.player.inventory;
  if (foods(spec).some((f) => (inv[f.id] ?? 0) > 0)) return null;
  const hunted = new Set((spec.creatures ?? []).filter((c) => c.kind !== "fish").flatMap((c) => c.drops.map((d) => d.item)));
  return foods(spec).filter((f) => hunted.has(f.id)).sort((a, b) => b.n - a.n)[0]?.id ?? null;
}
