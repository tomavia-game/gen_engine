// The open world the 3D harness draws for a spec: the real generator's when it produces an
// area with `open` (W1), otherwise the hand-built stand-in in dev/openMock.ts.
import type { BuiltWorld, GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { mockOpenWorld } from "../dev/openMock";

export function openWorldFor(spec: GameSpec): { world: BuiltWorld; mock: boolean } {
  try {
    const w = buildWorld(spec, spec.meta.seed);
    if (Object.values(w.areas).some((a) => a.open)) return { world: w, mock: false };
  } catch {
    // The generator does not know top_open yet: fall through to the stand-in.
  }
  return { world: mockOpenWorld(spec, spec.meta.seed), mock: true };
}
