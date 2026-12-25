import { slot, type BuiltWorld } from "@gen/spec";

export function listSlots(world: BuiltWorld): string[] {
  const keys = new Set<string>();
  for (const area of Object.values(world.areas)) {
    area.materials.forEach((m, i) => {
      if (i === 0) return;
      if (m.key) keys.add(m.key);
      if (m.cap) keys.add(m.cap);
    });
    for (const d of area.decor) keys.add(d.key);
    for (const k of area.backdrop) keys.add(k);
    for (const c of Object.values(area.scars ?? {})) {
      for (const d of c.decor ?? []) keys.add(d.key);
      for (const s of c.spawns) if (s.kind === "object" && s.objectType) keys.add(slot.objectType(s.objectType, area.biome));
    }
    for (const s of area.spawns) if (s.kind === "object" && s.objectType) keys.add(slot.objectType(s.objectType, area.biome));
  }
  return [...keys].sort();
}
