import * as simModule from "@gen/sim";
import * as worldgenModule from "@gen/worldgen";
import type { BuiltWorld, CreateSim, GameSpec } from "@gen/spec";

export type BuildWorld = (spec: GameSpec, seed: number) => BuiltWorld;

let override: { createSim: CreateSim; buildWorld: BuildWorld } | null = null;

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

export type RendererKind = "2d" | "3d";

export interface DeviceInfo {
  webgl2?: boolean;
  memoryGB?: number;
}

export const OPEN_MIN_MEMORY_GB = 2;
export const SLOW_FRAMES = { frames: 120, ms: 30 } as const;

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

const RENDERER_KEY = "gx.renderer";

export function loadRendererPref(): RendererKind | null {
  try {
    const v = globalThis.localStorage?.getItem(RENDERER_KEY);
    return v === "2d" || v === "3d" ? v : null;
  } catch {
    return null;
  }
}

export function saveRendererPref(kind: RendererKind): void {
  try {
    globalThis.localStorage?.setItem(RENDERER_KEY, kind);
  } catch {
  }
}

export function initialRenderer(spec: GameSpec, forced: "auto" | "2d" | "3d" | undefined, pref: RendererKind | null, device: DeviceInfo = detectDevice()): { kind: RendererKind; watch: boolean } {
  const auto = chooseRenderer(spec, device);
  if (!spec.open) return { kind: auto, watch: false };
  const can3d = device.webgl2 !== false;
  if (forced === "2d" || forced === "3d") return { kind: forced === "3d" && can3d ? "3d" : "2d", watch: false };
  if (pref === "2d") return { kind: "2d", watch: false };
  if (pref === "3d" && can3d) return { kind: "3d", watch: false };
  return { kind: auto, watch: auto === "3d" };
}
