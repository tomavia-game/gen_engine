import type { GameSpec } from "@gen/spec";

/** Region id an id belongs to (region, landmark, npc, boss, enemy, object, item placed by a beat). */
export function locateRef(spec: GameSpec, ref: string): string | undefined {
  if (!ref) return undefined;
  for (const r of spec.regions) if (r.id === ref) return r.id;
  for (const r of spec.regions) if (r.landmarks.some((l) => l.id === ref)) return r.id;
  const npc = spec.npcs.find((n) => n.id === ref);
  if (npc) return npc.region;
  for (const r of spec.regions) if (r.boss === ref) return r.id;
  const obj = spec.objects.find((o) => o.id === ref);
  if (obj) return obj.region;
  for (const r of spec.regions) if (r.beats.some((b) => b.ref === ref)) return r.id;
  for (const r of spec.regions) if (r.enemies.some((e) => e.enemy === ref)) return r.id;
  return undefined;
}
