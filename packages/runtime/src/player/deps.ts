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

/* ------------------------------------------------------- renderer choice (R1) */

export type RendererKind = "2d" | "3d";

/** What the device offers, for the renderer choice. Absent fields count as capable. */
export interface DeviceInfo {
  webgl2?: boolean;
  /** navigator.deviceMemory in GB, when the browser reports it. */
  memoryGB?: number;
}

/** Below this much reported memory an open world draws in 2D (docs/OPENWORLD.md "2D fallback"). */
export const OPEN_MIN_MEMORY_GB = 2;
/** The first frames of 3D are watched; averaging slower than this falls back to 2D. */
export const SLOW_FRAMES = { frames: 120, ms: 30 } as const;

/**
 * Which renderer draws a game. Top-view games that ask for "3d" get the
 * three.js renderer, as before. Open worlds are 3D by default on capable
 * devices and 2D when WebGL2 is missing or the device reports little memory;
 * everything else is 2D.
 */
export function chooseRenderer(spec: GameSpec, device: DeviceInfo = detectDevice()): RendererKind {
  if (spec.meta.view !== "top") return "2d";
  if (spec.meta.render !== "3d" && !spec.open) return "2d";
  if (!spec.open) return "3d";
  if (device.webgl2 === false) return "2d";
  if (device.memoryGB !== undefined && device.memoryGB < OPEN_MIN_MEMORY_GB) return "2d";
  return "3d";
}

export function detectDevice(): DeviceInfo {
  if (typeof document === "undefined") return {};
  let webgl2 = true;
  try {
    webgl2 = !!document.createElement("canvas").getContext("webgl2");
  } catch {
    webgl2 = false;
  }
  const memoryGB = (globalThis.navigator as { deviceMemory?: number } | undefined)?.deviceMemory;
  return memoryGB !== undefined ? { webgl2, memoryGB } : { webgl2 };
}

/**
 * Watches the first frames of an open world in 3D. `add` returns true once,
 * when the first SLOW_FRAMES.frames counted frames averaged over SLOW_FRAMES.ms;
 * the shell then switches to 2D and offers to switch back. The first ten frames
 * (shader compiles, uploads) are not counted; pass only frames that drew the world.
 */
export class SlowFrameWatch {
  private n = 0;
  private sum = 0;
  private done = false;

  add(ms: number): boolean {
    if (this.done) return false;
    this.n++;
    if (this.n <= 10) return false;
    this.sum += ms;
    if (this.n - 10 < SLOW_FRAMES.frames) return false;
    this.done = true;
    return this.sum / SLOW_FRAMES.frames > SLOW_FRAMES.ms;
  }
}
