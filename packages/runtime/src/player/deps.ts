/**
 * The simulation and world generator entry points. Looked up through the
 * module namespaces so the shell compiles while those packages are stubs;
 * once they export `createSim` and `buildWorld` these resolve to them.
 */
import * as simModule from "@gen/sim";
import * as worldgenModule from "@gen/worldgen";
import type { BuiltWorld, CreateSim, GameSpec } from "@gen/spec";

export type BuildWorld = (spec: GameSpec, seed: number) => BuiltWorld;

let override: { createSim: CreateSim; buildWorld: BuildWorld } | null = null;

/** Dev harnesses and tests can supply an engine before the real packages are wired. */
export function overrideEngine(e: { createSim: CreateSim; buildWorld: BuildWorld } | null): void {
  override = e;
}

export function resolveCreateSim(): CreateSim | null {
  if (override) return override.createSim;
  const m = simModule as unknown as Record<string, unknown>;
  return typeof m.createSim === "function" ? (m.createSim as CreateSim) : null;
}

export function resolveBuildWorld(): BuildWorld | null {
  if (override) return override.buildWorld;
  const m = worldgenModule as unknown as Record<string, unknown>;
  return typeof m.buildWorld === "function" ? (m.buildWorld as BuildWorld) : null;
}
