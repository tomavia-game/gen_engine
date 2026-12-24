import type { GameSpec } from "@gen/spec";
import { forEachActionList } from "../view";

export function openEnemies(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  if (!spec.open) return out;
  const districts = new Set(spec.regions.filter((r) => r.layout === "top_open").map((r) => r.id));
  for (const f of spec.factions ?? []) {
    if (f.kind === "law") {
      if (spec.open.wanted.faction === f.id) for (const r of f.ranks) out.add(r.enemy);
      continue;
    }
    if (f.turf.some((t) => districts.has(t))) for (const m of f.members) out.add(m);
  }
  forEachActionList(spec, (arr) => (arr as { do: string; text?: string }[]).forEach((a) => {
    if (a.do === "spawn_vehicle" && a.text) out.add(a.text);
  }));
  return out;
}

export function openRenewable(spec: GameSpec, item: string): number {
  if (!spec.open) return 0;
  let n = 0;
  for (const b of spec.blocks ?? []) if ((b.abundance > 0 || b.kind === "crop") && b.drops.some((d) => d.item === item)) n++;
  for (const r of spec.recipes ?? []) if (r.item === item) n++;
  for (const c of spec.creatures ?? []) if (c.drops.some((d) => d.item === item) || (c.kind === "herd" && c.food && c.gives === item)) n++;
  return n;
}
