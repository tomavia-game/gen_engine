/**
 * Vehicle destruction as the 3D open world draws it, as pure functions (docs/feedback/streams/
 * b-visuals.md, Design 2 to 4): which stage a vehicle is in, which art its burnt body uses, and
 * what each stage emits. vehicles.ts is a thin layer over these so they are tested headless.
 */
import { vehicleVisualState, VEHICLE_VISUAL, WRECK_CLASS_OF, type EntityView } from "@gen/spec";

/** A vehicle's damage stage as this renderer draws it. */
export type VehStage = "intact" | "damaged" | "critical" | "burning" | "wreck";

/**
 * The one place the renderer reads a vehicle's stage. Today it is `vehicleVisualState`
 * (packages/spec/src/visuals.ts: smoke at 50%, flames at 25%, `Flag.Wrecking` burning,
 * `anim: "dead"` wreck). Stream C's `damageStage` (dented, smoking, burning, wreck) maps onto
 * the same five: dented = damaged, smoking = critical. Swap the body here when it lands.
 */
export function vehicleStage(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehStage {
  return vehicleVisualState(e);
}

/** How far into its stage a vehicle is, 0..1 (for damage: how close to the next stage). */
export function stageDepth(stage: VehStage, hpFrac: number): number {
  const c = (v: number) => Math.max(0, Math.min(1, v));
  if (stage === "damaged") return c((VEHICLE_VISUAL.smokeAt - hpFrac) / (VEHICLE_VISUAL.smokeAt - VEHICLE_VISUAL.fireAt));
  if (stage === "critical") return c((VEHICLE_VISUAL.fireAt - hpFrac) / VEHICLE_VISUAL.fireAt);
  return 0;
}

/** Smoke colours: light grey when the damage first shows, dark (about 18% value, never black) when flames start. */
export const SMOKE_LIGHT = 0xb4b2ae;
export const SMOKE_DARK = 0x2e2b2a;
/** Vehicles that get their full fire and smoke at once, nearest the camera first; the rest get a trickle. */
export const FULL_FX_VEHICLES = 4;

/** Mix two colours. */
function mixc(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** The smoke's tint for a share of health: changes smoothly from light grey to dark as damage grows. */
export function smokeTint(hpFrac: number): number {
  const t = Math.max(0, Math.min(1, (VEHICLE_VISUAL.smokeAt - hpFrac) / (VEHICLE_VISUAL.smokeAt - VEHICLE_VISUAL.fireAt)));
  return mixc(SMOKE_LIGHT, SMOKE_DARK, t);
}

/** Seconds a wreck's smoke takes to die away. */
export const WRECK_SMOKE_S = 20;

/** What a vehicle emits and how its body draws in a stage. Rates are per second at high quality. */
export interface StageFx {
  /** Smoke puffs per second from the engine end. */
  smoke: number;
  smokeColor: number;
  /** Puff size at birth, tiles; it doubles as it rises. */
  smokeSize: number;
  /** Rise speed, tiles per second. */
  smokeRise: number;
  smokeLife: number;
  smokeAlpha: number;
  /** Flame particles per second over the body, and their size. */
  flames: number;
  flameSize: number;
  /** Spark bursts per second. */
  sparks: number;
  /** Radius of the flickering fire light, tiles (0: none). */
  light: number;
  /** The body draws charred (baked or tinted) and crumpled. */
  charred: boolean;
  crumpled: boolean;
  /** Headlights, tail lights and the siren may show. */
  lamps: boolean;
  /** Darkening of the ground under it, 0..1 (scorch layer). */
  scorch: number;
}

const NONE: StageFx = { smoke: 0, smokeColor: 0, smokeSize: 0, smokeRise: 0, smokeLife: 0, smokeAlpha: 0, flames: 0, flameSize: 0, sparks: 0, light: 0, charred: false, crumpled: false, lamps: true, scorch: 0 };

/**
 * The effects of a stage. `depth` is `stageDepth` (more smoke as hp falls), `age` the seconds a
 * wreck has lain (its smoke thins to nothing over WRECK_SMOKE_S); low quality halves the rates.
 */
export function stageFx(stage: VehStage, depth: number, age: number, quality: "low" | "high", hpFrac = 1): StageFx {
  const q = quality === "low" ? 0.5 : 1;
  switch (stage) {
    case "intact":
      return NONE;
    case "damaged":
      return { ...NONE, smoke: (2.5 + depth * 4) * q, smokeColor: smokeTint(hpFrac), smokeSize: 0.4 + depth * 0.3, smokeRise: 1.3, smokeLife: 1.3 + depth * 0.5, smokeAlpha: 0.45 + depth * 0.15 };
    case "critical":
      // Dark smoke, sparks and at most a small flicker: large flames mean the blast is coming, so only `burning` has them.
      return { ...NONE, smoke: (7 + depth * 4) * q, smokeColor: SMOKE_DARK, smokeSize: 0.7 + depth * 0.2, smokeRise: 1.8, smokeLife: 1.9, smokeAlpha: 0.7, flames: (2 + depth * 2) * q, flameSize: 0.22 + depth * 0.06, sparks: 1.2 * q, scorch: 0 };
    case "burning":
      return { ...NONE, smoke: 14 * q, smokeColor: SMOKE_DARK, smokeSize: 1.1, smokeRise: 2.6, smokeLife: 2.6, smokeAlpha: 0.8, flames: 30 * q, flameSize: 0.95, sparks: 1.6 * q, light: 6.5, charred: true, lamps: false, scorch: 0.6 };
    case "wreck": {
      const left = Math.max(0, 1 - age / WRECK_SMOKE_S);
      const embers = Math.max(0, 1 - age / 4);
      return {
        ...NONE, smoke: 5 * left * q, smokeColor: 0x4a4644, smokeSize: 0.6 + 0.3 * left, smokeRise: 1.4, smokeLife: 2.2, smokeAlpha: 0.35 + 0.3 * left,
        flames: 8 * embers * q, flameSize: 0.45, light: embers > 0 ? 4 * embers : 0, charred: true, crumpled: true, lamps: false, scorch: 0.75,
      };
    }
  }
}

/** Where a burnt body's picture comes from, best first (Design 3). */
export type WreckSource =
  /** The vehicle's own state art, `vehicle:<id>#wreck`, directional. */
  | "own"
  /** The size class's directional wreck, `vehicle:_wreck_<class>` with `frames.dir`. */
  | "class"
  /** The vehicle's own directional frames, charred in the browser (assets/derive.ts). */
  | "derived"
  /** A single-view wreck picture: only for a vehicle that has no directional art of its own. */
  | "single"
  /** The low-poly model, charred and squashed. */
  | "model";

/** What a slot resolves to: directional art (five views), one view, or nothing. */
export type SlotLayout = "dir" | "single" | null;

/**
 * The art a vehicle's burnt body uses. `probe` says what a slot key resolves to in the bundle;
 * `ownDir` whether the vehicle itself has directional art. A single-view picture is never used
 * for a vehicle with directional art: swapping a heading-aware sprite for one fixed view is
 * what made the car look as if it turned on the spot.
 */
export function wreckArt(ref: string, kind: string, ownDir: boolean, probe: (key: string) => SlotLayout): { source: WreckSource; key?: string } {
  const own = `vehicle:${ref}#wreck`;
  if (probe(own) === "dir") return { source: "own", key: own };
  const cls = WRECK_CLASS_OF[kind];
  if (cls) {
    for (const c of cls.cls === cls.legacy ? [cls.cls] : [cls.cls, cls.legacy]) {
      const key = `vehicle:_wreck_${c}`;
      if (probe(key) === "dir") return { source: "class", key };
    }
  }
  if (ownDir) return { source: "derived" };
  if (probe(own) === "single") return { source: "single", key: own };
  if (cls) {
    const key = `vehicle:_wreck_${cls.legacy}`;
    if (probe(key) === "single") return { source: "single", key };
  }
  return { source: "model" };
}

/**
 * Emission on time, not by a per-frame dice roll, so a slow frame does not thin the fire:
 * add `rate * dt` to the accumulator, emit its whole part, keep the rest.
 */
export function emitOnTime(acc: number, rate: number, dt: number): { n: number; acc: number } {
  if (rate <= 0) return { n: 0, acc: 0 };
  const a = acc + rate * dt;
  const n = Math.min(32, Math.floor(a));
  return { n, acc: a - Math.floor(a) };
}

/** The vehicles that get full fire and smoke: the nearest `cap` of those that have any. */
export function fullFxSet(cands: readonly { id: number; d: number }[], cap = FULL_FX_VEHICLES): Set<number> {
  return new Set([...cands].sort((a, b) => a.d - b.d || a.id - b.id).slice(0, cap).map((c) => c.id));
}
