/**
 * Static estimate of the raw items a survival game consumes: every gather,
 * collect, craft and build objective plus one craft of every recipe, expanded
 * through recipes down to items no recipe makes. The generator places at least
 * three times this from natural blocks; the world check reports it per item.
 */
import type { GameSpec } from "@gen/spec";

export function demandOfSpec(spec: GameSpec): Map<string, number> {
  const recipes = spec.recipes ?? [];
  const blocks = spec.blocks ?? [];
  const need = new Map<string, number>();
  const add = (item: string, n: number, depth = 0) => {
    const r = recipes.find((x) => x.item === item);
    if (r && depth < 8) {
      const crafts = Math.ceil(n / r.n);
      for (const inp of r.inputs) add(inp.item, crafts * inp.n, depth + 1);
      return;
    }
    need.set(item, (need.get(item) ?? 0) + n);
  };
  for (const q of spec.quests)
    for (const st of q.stages) {
      const o = st.objective;
      const n = Math.max(1, o.n ?? 1);
      if (o.type === "gather" || o.type === "collect") need.set(o.ref, (need.get(o.ref) ?? 0) + n);
      else if (o.type === "craft") add(o.ref, n);
      else if (o.type === "build") {
        const b = blocks.find((x) => x.id === o.ref);
        if (b?.item) add(b.item, n);
      }
    }
  for (const r of recipes) for (const inp of r.inputs) add(inp.item, inp.n);
  return need;
}
