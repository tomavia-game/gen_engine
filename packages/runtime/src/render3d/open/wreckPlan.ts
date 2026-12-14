/**
 * Vehicle destruction as the 3D open world draws it, as pure functions (docs/feedback/streams/
 * b-visuals.md, Design 2 to 4): which stage a vehicle is in, which art its burnt body uses, and
 * what each stage emits. vehicles.ts is a thin layer over these so they are tested headless.
 */
import { Flag, VEHICLE, WRECK_CLASS_OF, damageStage, type DamageStage, type EntityView } from "@gen/spec";

/** A vehicle's damage stage as this renderer draws it: the sim's (destruction.ts). */
export type VehStage = DamageStage;

/**
 * The one place the renderer reads a vehicle's stage: `damageStage` (dented at VEHICLE.stage.dented
 * of max hp, smoking at VEHICLE.stage.smoking, burning on the fuse, wreck with `Flag.Wrecked`).
 * A dead vehicle without `Flag.Wrecked` (a save from before the husks) also draws as a wreck.
 */
export function vehicleStage(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehStage {
  if (e.anim === "dead" && !(e.flags & Flag.Wrecking)) return "wreck";
  return damageStage(e);
}

/**
 * A mount is an animal: it is hurt, then gone. It never smokes, burns, blows up or lies as a wreck,
 * whatever the sim sends for it (code review 5, f1). Both open-world renderers read these two.
 */
export const burns = (kind: string): boolean => kind !== "mount";
/** The stage a vehicle of this kind is drawn in: a mount is always drawn as itself. */
export const stageOf = (kind: string, e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">): VehStage => (burns(kind) ? vehicleStage(e) : "intact");
/** A mount the sim has taken down (its fuse, its husk, or dead) is not drawn at all: gone, not a burnt horse. */
export const mountDown = (kind: string, e: Pick<EntityView, "flags" | "anim">): boolean =>
  !burns(kind) && (e.anim === "dead" || (e.flags & (Flag.Wrecking | Flag.Wrecked)) !== 0);

const DENTED = VEHICLE.stage.dented, SMOKING = VEHICLE.stage.smoking;

/** How far into its stage a vehicle is, 0..1 (dented and smoking: how close to the next stage). */
export function stageDepth(stage: VehStage, hpFrac: number): number {
  const c = (v: number) => Math.max(0, Math.min(1, v));
  if (stage === "dented") return c((DENTED - hpFrac) / (DENTED - SMOKING));
  if (stage === "smoking") return c((SMOKING - hpFrac) / SMOKING);
  return 0;
}

/** Smoke colours: light grey wisps when dented, dark (about 18% value, never black) when smoking. */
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
  const t = Math.max(0, Math.min(1, (DENTED - hpFrac) / (DENTED - SMOKING)));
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
  /**
   * 0..1: how far the body's own picture is dulled toward soot before it burns. Smoke alone did not
   * read at low quality in the chase camera (the state flow measured dented at 0.74 times the scene's
   * own movement), so damage also shows on the body itself.
   */
  soot: number;
  /** The body draws charred (baked or tinted) and crumpled. */
  charred: boolean;
  crumpled: boolean;
  /** Headlights, tail lights and the siren may show. */
  lamps: boolean;
  /** Darkening of the ground under it, 0..1 (scorch layer). */
  scorch: number;
}

const NONE: StageFx = { smoke: 0, smokeColor: 0, smokeSize: 0, smokeRise: 0, smokeLife: 0, smokeAlpha: 0, flames: 0, flameSize: 0, sparks: 0, light: 0, soot: 0, charred: false, crumpled: false, lamps: true, scorch: 0 };

/**
 * The effects of a stage. `depth` is `stageDepth` (more smoke as hp falls), `age` the seconds a
 * wreck has lain (its smoke thins to nothing over WRECK_SMOKE_S); low quality halves the rates.
 */
export function stageFx(stage: VehStage, depth: number, age: number, quality: "low" | "high", hpFrac = 1): StageFx {
  const q = quality === "low" ? 0.5 : 1;
  // The warning stages keep most of their smoke at low quality: they are few particles and must still read.
  const qWarn = quality === "low" ? 0.8 : 1;
  switch (stage) {
    case "intact":
      return NONE;
    case "dented":
      return { ...NONE, soot: 0.3 + depth * 0.15, smoke: (8 + depth * 5) * qWarn, smokeColor: smokeTint(hpFrac), smokeSize: 0.7 + depth * 0.35, smokeRise: 0.9, smokeLife: 1.8 + depth * 0.4, smokeAlpha: 0.75 + depth * 0.15 };
    case "smoking":
      // Dark smoke, sparks and at most a small flicker: large flames mean the blast is coming, so only `burning` has them.
      return { ...NONE, soot: 0.6 + depth * 0.15, smoke: (12 + depth * 5) * qWarn, smokeColor: SMOKE_DARK, smokeSize: 1.05 + depth * 0.25, smokeRise: 1.2, smokeLife: 2.2, smokeAlpha: 0.85, flames: (2 + depth * 2) * q, flameSize: 0.22 + depth * 0.06, sparks: 1.2 * q, scorch: 0 };
    case "burning":
      return { ...NONE, smoke: 20 * q, smokeColor: SMOKE_DARK, smokeSize: 1.2, smokeRise: 1.5, smokeLife: 2.8, smokeAlpha: 1, flames: 45 * q, flameSize: 1.5, sparks: 1.6 * q, light: 6.5, charred: true, lamps: false, scorch: 0.6 };
    case "wreck": {
      const left = Math.max(0, 1 - age / WRECK_SMOKE_S);
      const embers = Math.max(0, 1 - age / 4);
      return {
        ...NONE, smoke: 6 * left * q, smokeColor: 0x4a4644, smokeSize: 0.8 + 0.4 * left, smokeRise: 1.4, smokeLife: 2.2, smokeAlpha: 0.35 + 0.3 * left,
        flames: 8 * embers * q, flameSize: 0.45, light: embers > 0 ? 4 * embers : 0, charred: true, crumpled: true, lamps: false, scorch: 0.75,
      };
    }
  }
}

/** Where a burnt body's picture comes from, best first (Design 3). */
/**
 * A charred bake is asked for ahead of the fire (review 5 f8): from the smoking stage on, so it is
 * baked off the hot frame by the time the body burns. A mount never burns, so never bakes.
 */
export const bakeAhead = (kind: string, stage: VehStage): boolean => burns(kind) && (stage === "smoking" || stage === "burning" || stage === "wreck");

/** A vehicle's burnt body as held from an earlier frame, with the texture bridge's counters when it was chosen. */
export interface BurntHeld {
  /** `TexBridge.epoch` then: it moves when the bridge disposes what it handed out. */
  epoch: number;
  /** `TexBridge.charVersion` then: it moves when a charred bake finishes. */
  ver: number;
  /** The charred bake was still pending (the body draws with the dark tint meanwhile). */
  wait: boolean;
  /** Seconds until resolved-but-loading art is looked for again. */
  check: number;
}

/**
 * What to do with a held burnt body this frame: "drop" when the bridge has disposed its textures
 * since (an area change's sweep, destroy), so no disposed texture is drawn and everything is derived
 * again; "again" when a bake it waited on has finished or its look-again time ran out; else "keep".
 */
export function burntHold(h: BurntHeld, epoch: number, version: number): "keep" | "again" | "drop" {
  if (h.epoch !== epoch) return "drop";
  if (h.wait) return h.ver === version ? "keep" : "again";
  return h.check > 0 ? "keep" : "again";
}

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
/**
 * `ownSingle`: the vehicle itself is drawn as one picture (art with no directional set). Only then may a
 * single-view wreck stand in for it. A vehicle drawn as the low-poly model gets the model charred, which
 * keeps its heading: one fixed picture in its place is the "rotated copy" this round set out to remove.
 */
export function wreckArt(ref: string, kind: string, ownDir: boolean, probe: (key: string) => SlotLayout, ownSingle = false): { source: WreckSource; key?: string } {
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
  if (!ownSingle) return { source: "model" };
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
