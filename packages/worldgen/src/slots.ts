import { slot, type BuiltWorld } from "@gen/spec";

/**
 * Every art slot key a world references: terrain materials and caps, decor,
 * landmarks, backdrops, and the generic look of generator-placed objects
 * (`objtype:<type>:<biome>`). The asset stage resolves these; sorted and unique.
 */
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
    for (const s of area.spawns) if (s.kind === "object" && s.objectType) keys.add(slot.objectType(s.objectType, area.biome));
  }
  return [...keys].sort();
}
