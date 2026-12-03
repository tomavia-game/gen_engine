/**
 * What an open world adds to the spec-level counts the older checks make: enemies
 * that appear without a region mix (faction members on their turf, the law's ranks,
 * drivers of spawned vehicles) and items that come from blocks and recipes.
 * Both return nothing for a game without `open`.
 */
import type { GameSpec } from "@gen/spec";
import { forEachActionList } from "../view";

/** Enemies an open world spawns besides region mixes, minions and spawn_enemy. */
export function openEnemies(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  if (!spec.open) return out;
  const districts = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  for (const f of spec.factions ?? []) {
    if (f.kind === "law") {
      if (spec.open.wanted.faction === f.id) for (const r of f.ranks) out.add(r.enemy);
      continue;
    }
    // Camps of 3 to 5 members stand in every turf district (W1, step 9).
    if (f.turf.some((t) => districts.has(t))) for (const m of f.members) out.add(m);
  }
  forEachActionList(spec, (arr) => (arr as { do: string; text?: string }[]).forEach((a) => {
    if (a.do === "spawn_vehicle" && a.text) out.add(a.text);
  }));
  return out;
}

/** Whether an item comes from a natural block, a planted crop, a recipe or an animal (all renewable for counting). */
export function openRenewable(spec: GameSpec, item: string): number {
  if (!spec.open) return 0;
  let n = 0;
  for (const b of spec.blocks ?? []) if ((b.abundance > 0 || b.kind === "crop") && b.drops.some((d) => d.item === item)) n++;
  for (const r of spec.recipes ?? []) if (r.item === item) n++;
  // V1 animals: what is hunted or caught, and what a tame herd animal gives every day.
  for (const c of spec.creatures ?? []) if (c.drops.some((d) => d.item === item) || (c.kind === "herd" && c.food && c.gives === item)) n++;
  return n;
}
