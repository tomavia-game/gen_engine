/**
 * Vehicle destruction in the 2D open-world fallback, as pure functions (docs/feedback/streams/
 * b-visuals.md, Design 2 to 4). The stage, its rates and the on-time emission are the 3D open
 * world's own (render3d/open/wreckPlan.ts, which imports only @gen/spec), so both renderers show
 * the same stages; what differs is the art (a top-down frame rotated by the heading) and the pools.
 * vehicles.ts and vehfx.ts are thin Pixi layers over this file.
 */
import { WRECK_CLASS_OF, type EntityView } from "@gen/spec";
import { stageDepth, stageFx, stageOf, type StageFx, type VehStage } from "../../render3d/open/wreckPlan";

export { burns, emitOnTime, fullFxSet, mountDown, smokeTint, stageDepth, stageFx, stageOf, vehicleStage, FULL_FX_VEHICLES, SMOKE_DARK, SMOKE_LIGHT, WRECK_SMOKE_S } from "../../render3d/open/wreckPlan";
export type { StageFx, VehStage } from "../../render3d/open/wreckPlan";

/* ------------------------------------------------------------------ art */

/** Where the 2D burnt body's picture comes from, best first. */
export type Wreck2Source =
  /** `vehicle:<id>#wreck` with a `top` frame. */
  | "own"
  /** `vehicle:_wreck_<class>` with a `top` frame (the directional class wrecks have one). */
  | "class"
  /** The vehicle's own `top` frame, charred in the browser (assets/derive.ts). */
  | "derived"
  /** A single three-quarter picture: only for a vehicle with no top art of its own. */
  | "single"
  /** The vehicle's drawn stand-in (vehicleCanvas), charred: no art at all. */
  | "drawn";

/** What a slot resolves to for a top-down renderer: art with a `top` frame, one view only, or nothing. */
export type TopLayout = "top" | "single" | null;

/**
 * The art of a burnt body in the top-down fallback. A single three-quarter view is never used
 * for a vehicle that has a top frame: it would stand upright in a top-down world and lose the
 * heading. The class wreck tries the size class first, then its legacy name (a boat's wreck may
 * still be filed as `heavy`).
 */
export function wreckArt2d(ref: string, kind: string, ownTop: boolean, probe: (key: string) => TopLayout, ownSingle = false): { source: Wreck2Source; key?: string } {
  const own = `vehicle:${ref}#wreck`;
  if (probe(own) === "top") return { source: "own", key: own };
  const cls = WRECK_CLASS_OF[kind];
  const names = cls ? (cls.cls === cls.legacy ? [cls.cls] : [cls.cls, cls.legacy]) : [];
  for (const c of names) {
    const key = `vehicle:_wreck_${c}`;
    if (probe(key) === "top") return { source: "class", key };
  }
  if (ownTop) return { source: "derived" };
  // Only a vehicle that is itself one upright picture may become one: a vehicle the fallback draws in code
  // rotates with its heading, and so does its charred stand-in.
  if (!ownSingle) return { source: "drawn" };
  if (probe(own) === "single") return { source: "single", key: own };
  for (const c of names) {
    const key = `vehicle:_wreck_${c}`;
    if (probe(key) === "single") return { source: "single", key };
  }
  return { source: "drawn" };
}

/** How the body draws in a stage: its paint, charred in place (the fuse), or the husk. */
export type BodyMode = "paint" | "charred" | "wreck";

export function bodyMode(stage: VehStage): BodyMode {
  return stage === "wreck" ? "wreck" : stage === "burning" ? "charred" : "paint";
}

/** The husk is a little shorter and narrower than the car it was. */
export const WRECK_SHRINK = 0.92;

/** Tint over the body: paint dulls a little as damage grows; a char bake that failed falls back to a dark tint. */
export function bodyTint(stage: VehStage, depth: number, baked: boolean): number {
  if (stage === "burning" || stage === "wreck") return baked ? 0xffffff : 0x4a3c36;
  if (stage === "smoking") return 0xb4aea6;
  if (stage === "dented") return depth > 0.5 ? 0xd4d0ca : 0xe4e0da;
  return 0xffffff;
}

/** Everything the layer needs to draw one vehicle in its stage (the entity probe reads this). */
export interface VehLook {
  stage: VehStage;
  mode: BodyMode;
  fx: StageFx;
  tint: number;
}

export function vehLook(e: Pick<EntityView, "hp" | "maxHp" | "flags" | "anim">, wreckAge: number, quality: "low" | "high", baked = true, kind = "car"): VehLook {
  // A mount is always drawn as itself (wreckPlan.stageOf).
  const stage = stageOf(kind, e);
  const frac = e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1;
  const depth = stageDepth(stage, frac);
  return { stage, mode: bodyMode(stage), fx: stageFx(stage, depth, wreckAge, quality, frac), tint: bodyTint(stage, depth, baked) };
}

/** Seconds a husk takes to fade out when the sim takes it away (`destruct` stage "gone"). */
export const GONE_FADE_S = 1;

/* ---------------------------------------------------------------- blast */

/** The vehicle blast in 2D: times in seconds, sizes in tiles (the 3D BLAST's numbers, for one view). */
export const BLAST2D = {
  flash: 0.6,
  flashDecay: 45,
  fireballPuffs: 14,
  fireballLife: 0.75,
  ringTo: 1.5,
  ringLife: 0.45,
  sparks: 30,
  debrisMin: 6,
  debrisMax: 10,
  /** Debris: seconds in flight (one bounce), lying still, then fading. */
  debrisFly: 0.9,
  debrisRest: 8,
  debrisFade: 1.2,
  smokePuffs: 16,
  smokeFor: 1.4,
  lightR: 4,
  lightLife: 0.7,
  /** The 2D view is overhead: the overhead camera's shake (0..1 trauma). */
  shake: 0.6,
  /** `fx:explosion` frames: hold per frame, ms (about 560 in all), and drawn size in blast radii. */
  flipHold: [40, 50, 60, 70, 75, 80, 90, 95] as readonly number[],
  flipSize: 2.2,
  /** Scorch radius in blast radii: smaller than 3D's, as from overhead the whole mark is in view at once. */
  scorch: 0.7,
} as const;

/** How many debris pieces a blast throws: 6 to 10 (a seeded draw in 0..1). */
export function debrisCount(r: number): number {
  return BLAST2D.debrisMin + Math.min(BLAST2D.debrisMax - BLAST2D.debrisMin, Math.floor(r * (BLAST2D.debrisMax - BLAST2D.debrisMin + 1)));
}

/**
 * Where a thrown piece is after `t` seconds: out along (vx, vy) with drag so it stops, and a hop
 * (height, drawn as a lift toward the top of the screen) with one bounce. Returns [dx, dy, hop].
 */
export function debrisAt(vx: number, vy: number, up: number, t: number): [number, number, number] {
  const T = BLAST2D.debrisFly;
  const k = Math.min(t, T) / T;
  // Distance covered eases out: the piece slides to a stop at the end of its flight.
  const s = T * (1 - (1 - k) * (1 - k)) * 0.5;
  const first = 0.62;
  let hop = 0;
  if (k < first) {
    const u = k / first;
    hop = up * 4 * u * (1 - u);
  } else if (k < 1) {
    const u = (k - first) / (1 - first);
    hop = up * 0.3 * 4 * u * (1 - u);
  }
  return [vx * s, vy * s, hop];
}

/** Alpha of a resting piece: whole while it lies, then fading out. */
export function debrisAlpha(t: number): number {
  const end = BLAST2D.debrisFly + BLAST2D.debrisRest;
  if (t <= end) return 1;
  return Math.max(0, 1 - (t - end) / BLAST2D.debrisFade);
}

/** A flipbook frame after `ms` milliseconds with per-frame holds, or -1 once it has played. */
export function flipFrame(holdMs: readonly number[], ms: number): number {
  let t = 0;
  for (let i = 0; i < holdMs.length; i++) {
    t += holdMs[i]!;
    if (ms < t) return i;
  }
  return -1;
}

/** Fewest frames an `fx:` slot needs to play as a flipbook (a single painted burst is not one). */
export const MIN_FLIP = 4;

/* ---------------------------------------------------------- crash and skid */

/** Sparks, dust and shake of a crash at `speed` tiles per second. */
export function crashFx(speed: number): { sparks: number; sparkSpeed: number; dust: number; spread: number; shake: number } {
  const k = Math.max(0, Math.min(1, speed / 20));
  return { sparks: 4 + Math.round(k * 12), sparkSpeed: 4 + k * 6, dust: 3 + Math.round(k * 7), spread: 0.6 + k, shake: k > 0.35 ? k * 1.6 : 0 };
}

/**
 * The rear wheels of a vehicle at (x, y) heading `dir`, `len` by `wid` tiles: where a skid lays its
 * two marks. Returns [x0, y0, x1, y1].
 */
export function rearWheels(x: number, y: number, dir: number, len: number, wid: number): [number, number, number, number] {
  const fx = Math.cos(dir), fy = Math.sin(dir);
  const bx = x - fx * len * 0.32, by = y - fy * len * 0.32;
  const s = wid * 0.36;
  return [bx - fy * s, by + fx * s, bx + fy * s, by - fx * s];
}

/* --------------------------------------------------------------- decals */

/** Decal timing and caps (Decision 7): scorch marks full for a minute then a 20 s fade; skid marks shorter. */
export const DECALS = {
  scorch: { cap: { high: 24, low: 12 }, hold: 60, fade: 20 },
  skid: { cap: { high: 48, low: 24 }, hold: 8, fade: 6 },
} as const;

export interface DecalSlot {
  on: boolean;
  x: number;
  y: number;
  /** Length along `rot` and width, tiles (a scorch is round: both its diameter). */
  len: number;
  wid: number;
  rot: number;
  /** Which art frame (scorch marks have three). */
  frame: number;
  age: number;
  strength: number;
}

/**
 * A fixed pool of ground decals: placing one when full reuses the oldest, so the count never
 * passes the cap and nothing is allocated after the pool fills.
 */
export class DecalPool {
  readonly slots: DecalSlot[] = [];
  private placed = 0;

  constructor(readonly cap: number, readonly hold: number, readonly fade: number) {}

  place(x: number, y: number, len: number, wid: number, rot: number, frame: number, strength = 1): number {
    let i = this.slots.findIndex((s) => !s.on);
    if (i < 0 && this.slots.length < this.cap) {
      this.slots.push({ on: false, x: 0, y: 0, len: 0, wid: 0, rot: 0, frame: 0, age: 0, strength: 1 });
      i = this.slots.length - 1;
    }
    if (i < 0) {
      // Full: the oldest goes.
      i = 0;
      for (let k = 1; k < this.slots.length; k++) if (this.slots[k]!.age > this.slots[i]!.age) i = k;
    }
    const s = this.slots[i]!;
    s.on = true;
    s.x = x;
    s.y = y;
    s.len = len;
    s.wid = wid;
    s.rot = rot;
    s.frame = frame;
    s.age = 0;
    s.strength = strength;
    this.placed++;
    return i;
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.on) continue;
      s.age += dt;
      if (s.age >= this.hold + this.fade) s.on = false;
    }
  }

  alpha(i: number): number {
    const s = this.slots[i];
    if (!s?.on) return 0;
    const k = s.age <= this.hold ? 1 : Math.max(0, 1 - (s.age - this.hold) / this.fade);
    return k * s.strength;
  }

  get live(): number {
    let n = 0;
    for (const s of this.slots) if (s.on) n++;
    return n;
  }

  get total(): number {
    return this.placed;
  }

  clear(): void {
    for (const s of this.slots) s.on = false;
  }
}

/**
 * Which explosions are a vehicle's blast already drawn: the explosion (with its `source`) and the
 * `destruct` "wreck" of the same blast arrive in one tick in either order, and the blast draws once.
 */
export class BlastClaims {
  private recent: { id: number; x: number; y: number; t: number }[] = [];

  /** True when a blast for this vehicle (or at this place) was drawn in the last half second. */
  claimed(x: number, y: number, id?: number): boolean {
    return this.recent.some((r) => (id !== undefined && r.id === id) || (r.x - x) ** 2 + (r.y - y) ** 2 < 1);
  }

  remember(x: number, y: number, id = -1): void {
    this.recent.push({ id, x, y, t: 0.5 });
  }

  update(dt: number): void {
    for (let i = this.recent.length - 1; i >= 0; i--) if ((this.recent[i]!.t -= dt) <= 0) this.recent.splice(i, 1);
  }
}
