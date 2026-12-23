import type { BuiltWorld, GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { mockOpenWorld } from "../dev/openMock";

export function openWorldFor(spec: GameSpec): { world: BuiltWorld; mock: boolean } {
  try {
    const w = buildWorld(spec, spec.meta.seed);
    if (Object.values(w.areas).some((a) => a.open)) return { world: w, mock: false };
  } catch {
  }
  return { world: mockOpenWorld(spec, spec.meta.seed), mock: true };
}
