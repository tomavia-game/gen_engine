/**
 * Adapter over @gen/worldgen (being built on v1-worldgen): buildWorld(spec,
 * seed) and listSlots(world). Before it merges, world slots are derived from
 * the spec's regions using the slot key helpers in @gen/spec.
 */
import * as worldgen from "@gen/worldgen";
import { DECOR_CATEGORIES, slot, type BuiltWorld, type GameSpec } from "@gen/spec";

const mod = worldgen as unknown as Record<string, unknown>;

export function tryBuildWorld(spec: GameSpec): { world?: BuiltWorld; error?: string } {
  if (typeof mod.buildWorld !== "function") return {};
  try {
    return { world: (mod.buildWorld as (s: GameSpec, seed: number) => BuiltWorld)(spec, spec.meta.seed) };
  } catch (err) {
    return { error: String((err as Error).message).slice(0, 300) };
  }
}

/** World slot keys (terrain, caps, props, backdrops, landmarks) a game needs. */
export function worldSlots(spec: GameSpec): { keys: string[]; source: "worldgen" | "fallback" } {
  if (typeof mod.listSlots === "function") {
    const { world } = tryBuildWorld(spec);
    if (world) {
      try {
        const keys = (mod.listSlots as (w: BuiltWorld) => string[])(world);
        if (Array.isArray(keys) && keys.length) return { keys: [...new Set(keys)], source: "worldgen" };
      } catch {
        /* fall back */
      }
    }
  }
  return { keys: fallbackWorldSlots(spec), source: "fallback" };
}

export function fallbackWorldSlots(spec: GameSpec): string[] {
  const keys = new Set<string>();
  const parts = spec.meta.view === "side" ? (["ground", "platform"] as const) : (["floor", "wall", "path"] as const);
  for (const r of spec.regions) {
    for (const p of parts) keys.add(slot.terrain(r.biome, p));
    if (spec.meta.view === "side") keys.add(slot.cap(r.biome));
    for (const d of ["far", "mid", "near"] as const) keys.add(slot.backdrop(r.biome, d));
    for (const c of Object.keys(DECOR_CATEGORIES) as (keyof typeof DECOR_CATEGORIES)[]) keys.add(slot.prop(r.biome, c));
    for (const l of r.landmarks) keys.add(slot.landmark(l.id));
  }
  return [...keys];
}
