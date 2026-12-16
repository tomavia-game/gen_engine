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
      // After the fresh fire and its smoke, the husk smoulders (`smoulder`): a thin pale wisp and a few
      // embers, so it still reads as a burnt-out car, not a dark blob, as long as the sim keeps it.
      const sm = smoulder(age);
      const smoke = Math.max(6 * left * q, sm.wisp);
      const wisp = sm.wisp > 0 && smoke === sm.wisp;
      return {
        ...NONE, smoke, smokeColor: wisp ? SMOULDER.wispColor : 0x4a4644, smokeSize: wisp ? SMOULDER.wispSize : 0.8 + 0.4 * left, smokeRise: 1.4, smokeLife: 2.2,
        smokeAlpha: wisp ? SMOULDER.wispAlpha : 0.35 + 0.3 * left,
        flames: Math.max(8 * embers * q, sm.embers), flameSize: embers > 0 ? 0.45 : SMOULDER.emberSize, light: embers > 0 ? 4 * embers : 0, charred: true, crumpled: true, lamps: false, scorch: 0.75,
      };
    }
  }
}

/**
 * The husk's smoulder after its fresh fire (feedback round, docs/feedback/streams/b-visuals/strip): it
 * lasts `SMOULDER.s` seconds, longer than the sim keeps a husk (VEHICLE.wreckLingerMax), so a husk does not
 * stop smouldering while it can be seen. It costs no draw call: the wisp goes through the smoke layer, the
 * embers through the flame layers and the glow through the glow sprites, all drawn already.
 */
export const SMOULDER = {
  s: 120,
  /** Wisp puffs per second, from `wisp0` falling to `wisp1` at the end; pale so it reads on dark ground. */
  wisp0: 2.2,
  wisp1: 0.8,
  wispColor: 0x8a8682,
  wispSize: 0.55,
  wispAlpha: 0.4,
  /** Procedural ember particles per second, and their size (tiles). */
  embers0: 3,
  emberSize: 0.18,
  /** Painted ember flames on the body and their height (tiles). */
  emberFlames: 2,
  emberH: 0.24,
  /** The warm glow over the body (additive sprite strength): it reads at night and is lost in daylight. */
  glow: 0.16,
} as const;

/** The smoulder of a husk `age` seconds old: wisp and ember rates, painted embers, glow; zeros before the fresh embers die (4 s) and after SMOULDER.s. */
export function smoulder(age: number): { wisp: number; embers: number; flames: number; glow: number } {
  if (age < 4 || age >= SMOULDER.s) return { wisp: 0, embers: 0, flames: 0, glow: 0 };
  const u = (age - 4) / (SMOULDER.s - 4);
  // Fades in over a second as the fresh embers go, then down slowly.
  const fin = Math.min(1, age - 4);
  const k = fin * (1 - u);
  return {
    wisp: (SMOULDER.wisp0 + (SMOULDER.wisp1 - SMOULDER.wisp0) * u) * fin,
    embers: SMOULDER.embers0 * k,
    flames: k > 0.35 ? SMOULDER.emberFlames : k > 0 ? 1 : 0,
    glow: SMOULDER.glow * k,
  };
}

/**
 * Night readability (docs/feedback/streams/b-visuals/strip/README.md). Smoke and fire sprites are not lit
 * by the scene, but the ground is: by night the ground falls to about a quarter of its noon value while dark
 * oil smoke keeps its own, close to the ground's, and the smoke vanishes. Real smoke at night is seen by the
 * light on it: the city's glow and the moon on its top, the fire under it.
 */
export const NIGHT_READ = {
  /** At full night smoke is lifted this share of the way to `smokeFloor` (never darkened). */
  smokeFloor: 0x9aa0ac,
  smokeLift: 0.5,
  /** Over a burning car the smoke is lit from below: this share of the way to `fireLit` at full night. */
  fireLit: 0xd07a40,
  fireShare: 0.35,
  /**
   * The husk's body tint at full night once its fresh embers are out (it rises over their 4 s): cards are lit by
   * the scene, so a charred body would sink into the dark street (overhead it matched the scorch under it).
   */
  huskLift: 5,
  /**
   * The same for a husk derived from the vehicle's own art (assets/derive.ts): its bare metal is kept darker than
   * a grey street by day (a shell the street's value lost its outline against the cobbles and failed the state
   * flow's heading check), so by night it takes more lift to read as grey metal off a black scorch.
   */
  huskLiftDerived: 6.5,
} as const;

/** The smoke colour by night (`night` 0 at day to 1): lighter toward the floor, warm over a fire. Identity by day. */
export function nightSmoke(color: number, night: number, fire: boolean): number {
  const n = Math.max(0, Math.min(1, night));
  if (n <= 0) return color;
  const lifted = mixc(color, NIGHT_READ.smokeFloor, NIGHT_READ.smokeLift * n);
  const out = fire ? mixc(lifted, NIGHT_READ.fireLit, NIGHT_READ.fireShare * n) : lifted;
  // Per channel, never darker than the smoke was.
  const ch = (s: number) => Math.max((color >> s) & 255, (out >> s) & 255);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** The tint factor of a husk `age` seconds old at `night`: 1 by day, rising to `lift` (NIGHT_READ.huskLift) at full night as its fresh embers die (4 s). */
export function huskTint(night: number, age = 4, lift: number = NIGHT_READ.huskLift): number {
  return 1 + (lift - 1) * Math.max(0, Math.min(1, night)) * Math.max(0, Math.min(1, age / 4));
}

/*
 * The husk at rest (docs/feedback/streams/b-visuals/strip/README.md, "the husk at rest"): 30 s after the blast,
 * once its fresh fire is out, a husk must still say "burnt-out car" without a flame. The shell (assets/derive.ts)
 * says "burnt out"; the night rim keeps its outline, which says "car", off a black scorch on a dark street; the
 * debris round it says "something blew up here".
 */

/**
 * The night rim: a pale ash-grey band just inside the husk's silhouette (assets/derive.ts `rimPixels`), drawn over
 * the body as strongly as the ground under the husk is dark. `floor`: the ground's light at full night away from
 * lamps as a share of noon (the scene's ground falls to about a quarter); the rim starts below `from` and is whole at
 * `full`; `gain`: how much brighter than the shell's lit value the rim is drawn at full strength; `warm`: per-channel
 * factors that keep it ash grey under the night's blue light (it read as a cold neon line without them); `toward`:
 * tiles it is drawn toward the camera, in front of the body card.
 */
export const HUSK_RIM = { floor: 0.25, from: 0.6, full: 0.32, gain: 0.75, base: 0.45, toward: 0.04, warm: [1.45, 1.08, 0.66] } as const;

/** Light on the ground at a point as a share of noon (0..1): the day, and by night the moon floor and the street lamps' light there (`lamp`, 0..1). */
export function groundLight(night: number, lamp: number): number {
  const n = Math.max(0, Math.min(1, night)), l = Math.max(0, Math.min(1, lamp));
  return 1 - n + n * (HUSK_RIM.floor + (1 - HUSK_RIM.floor) * l);
}

/** How strongly the rim shows (0..1) on ground lit at `ground` (`groundLight`): none in daylight or under a lamp, whole on a dark street. */
export function rimStrength(ground: number): number {
  return Math.max(0, Math.min(1, (HUSK_RIM.from - ground) / (HUSK_RIM.from - HUSK_RIM.full)));
}

/** The rim card's tint over its lift: about the shell's own value at no strength (so it never draws darker), `gain` times it at full. */
export function rimTint(strength: number): number {
  return HUSK_RIM.base + (HUSK_RIM.gain - HUSK_RIM.base) * Math.max(0, Math.min(1, strength));
}

/** Street lamps' light on the ground at (x, y), 0..1: the nearest lamp's linear falloff to 1.25 of its radius (as Lighting draws a lamp), times how far the lamps are on. */
export function lampLight(lamps: Iterable<{ readonly lamps: readonly { x: number; y: number; r: number }[] }>, x: number, y: number, on: number): number {
  if (on <= 0) return 0;
  let best = 0;
  for (const c of lamps)
    for (const l of c.lamps) {
      const R = l.r * 1.25;
      const dx = l.x - x, dy = l.y - y;
      if (dx * dx + dy * dy >= R * R) continue;
      best = Math.max(best, 1 - Math.sqrt(dx * dx + dy * dy) / R);
    }
  return Math.min(1, best * on);
}

/**
 * Debris round a husk: a few pieces of its own burnt shell lying on the scorch (`WRECK_DEBRIS.pieces` of them), cut
 * from its side view. Each has its place round the husk (`along` and `across` in tiles, in the husk's frame), its
 * size (tiles, the piece's width), and the piece of the side view it shows (`u`, `v`, `du`, `dv`: shares of that
 * frame). All from the vehicle id alone, so a husk's debris never moves between frames, sessions or renderers.
 */
export interface DebrisBit {
  along: number;
  across: number;
  size: number;
  u: number;
  v: number;
  du: number;
  dv: number;
  flip: boolean;
}

/**
 * Debris: how many pieces, their size range (tiles), the ring they lie in as shares of the scorch's radius
 * (`max(len, wid) * 0.6`), and `ash`: how much lighter than the husk's body they are drawn (ash-covered scraps on a
 * black scorch; at the husk's own value they vanished into it).
 */
export const WRECK_DEBRIS = { pieces: 6, min: 0.22, max: 0.4, inner: 0.62, outer: 0.95, ash: 2 } as const;

/** The debris of the husk of vehicle `id`, `len` by `wid` tiles (`DebrisBit`): deterministic, inside the scorch, outside the body. */
export function debrisLayout(id: number, len: number, wid: number): DebrisBit[] {
  const out: DebrisBit[] = [];
  const R = Math.max(len, wid) * 0.6;
  const n = WRECK_DEBRIS.pieces;
  for (let i = 0; i < n; i++) {
    const a = ((i + h01(id * 97 + i * 13) * 0.7) / n) * Math.PI * 2;
    const rr = R * (WRECK_DEBRIS.inner + (WRECK_DEBRIS.outer - WRECK_DEBRIS.inner) * h01(id * 61 + i * 7));
    // An ellipse round the body: along its length the ring is pushed out to clear the ends.
    let along = Math.cos(a) * Math.max(rr, len * 0.56 + 0.1), across = Math.sin(a) * Math.max(rr * 0.8, wid * 0.62 + 0.1);
    along = Math.max(-R, Math.min(R, along));
    across = Math.max(-R, Math.min(R, across));
    // A piece that would lie under the body slides out to its side.
    if (Math.abs(along) <= len / 2 && Math.abs(across) <= wid / 2) across = (across < 0 ? -1 : 1) * Math.min(R, wid / 2 + 0.12);
    const size = WRECK_DEBRIS.min + (WRECK_DEBRIS.max - WRECK_DEBRIS.min) * h01(id * 29 + i * 3);
    // Pieces of the side view's shell below the windows (doors, wings), never its ends, glass or wheels.
    const u = 0.22 + 0.42 * h01(id * 41 + i * 17), v = 0.44 + 0.18 * h01(id * 43 + i * 19);
    out.push({ along, across, size, u, v, du: 0.12 + 0.08 * h01(id * 47 + i), dv: 0.1 + 0.06 * h01(id * 53 + i), flip: h01(id * 59 + i) > 0.5 });
  }
  return out;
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

/*
 * Painted fire and smoke (`fx:fire`, `fx:smoke`; docs/feedback/streams/b-visuals.md, Design 4).
 * Both open-world renderers use these, so they draw the same flames in the same places.
 */

/** Painted flames and smoke: frame rate of the flame loop, the art's own grey, and the flame heights by stage, tiles. */
export const FIRE_ART = {
  fps: 12,
  /** The smoke sheet is painted at about this value so a multiply tint keeps its shading. */
  smokeValue: 0.7,
  /** Size wobble of a flame, a share of its height. */
  wobble: 0.09,
  burning: 1.55,
  smoking: 0.42,
  wreck: 0.75,
} as const;

/** How many painted flames stand on a burning body of length `len` tiles: 3 to 6, one fewer at low quality (never under 2). */
export function flameCount(len: number, quality: "low" | "high"): number {
  const n = Math.max(3, Math.min(6, Math.round(1 + len * 1.4)));
  return quality === "low" ? Math.max(2, n - 1) : n;
}

/** One painted flame on a vehicle: where along and across the body (shares of length and width), how tall (tiles), its loop phase 0..1. */
export interface FlameSlot {
  along: number;
  side: number;
  h: number;
  phase: number;
}

/** A small fixed hash of an integer to 0..1 (the slots of one vehicle stay put from frame to frame). */
function h01(n: number): number {
  let x = (n * 0x9e3779b1) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * The painted flames of a vehicle in a stage: burning spreads `flameCount` flames along the body;
 * smoking has one small flicker at the engine end (large flames mean the blast is coming); a fresh
 * wreck keeps a few embers that shrink to nothing over four seconds. `seed` is the vehicle's id.
 */
export function flamePlan(stage: VehStage, depth: number, age: number, len: number, quality: "low" | "high", seed: number): FlameSlot[] {
  const out: FlameSlot[] = [];
  if (stage === "smoking") {
    out.push({ along: 0.3, side: 0, h: FIRE_ART.smoking * (0.8 + 0.4 * depth), phase: h01(seed) });
    return out;
  }
  let n = 0, h = 0;
  if (stage === "burning") (n = flameCount(len, quality)), (h = FIRE_ART.burning);
  else if (stage === "wreck") {
    const embers = Math.max(0, 1 - age / 4);
    if (embers <= 0) {
      // The smoulder: one or two small embers on the body, their places fixed per vehicle.
      const n2 = smoulder(age).flames;
      for (let i = 0; i < n2; i++) out.push({ along: i ? 0.22 : -0.15, side: i ? -0.12 : 0.1, h: SMOULDER.emberH * (0.85 + 0.3 * h01(seed * 13 + i)), phase: h01(seed * 17 + i) });
      return out;
    }
    n = Math.max(embers > 0.25 ? 2 : 1, Math.round(flameCount(len, quality) * 0.6 * embers + 0.4));
    h = FIRE_ART.wreck * (0.5 + 0.5 * embers);
  } else return out;
  for (let i = 0; i < n; i++) {
    const r = h01(seed * 31 + i);
    // Evenly along the body with a little jitter, alternating sides, the middle ones tallest.
    const along = n === 1 ? 0 : -0.38 + (0.76 * i) / (n - 1) + (r - 0.5) * 0.08;
    const mid = 1 - Math.abs(along) * 0.6;
    out.push({ along, side: (i % 2 ? 0.18 : -0.18) * (0.6 + r * 0.6), h: h * mid * (0.85 + 0.3 * h01(seed * 7 + i)), phase: r });
  }
  return out;
}

/**
 * The painted flames of a vehicle outside the nearest FULL_FX_VEHICLES: fewer (the tallest half,
 * at least one, in their places along the body), each at full strength and size. The far share
 * thins the procedural emission; painted art is never drawn see-through to save cost.
 */
export function farFlames(slots: readonly FlameSlot[]): FlameSlot[] {
  if (slots.length <= 1) return [...slots];
  const keep = new Set([...slots.keys()].sort((a, b) => slots[b]!.h - slots[a]!.h || a - b).slice(0, Math.ceil(slots.length / 2)));
  return slots.filter((_, i) => keep.has(i));
}

/**
 * First person inside the player's own burning vehicle (the body is hidden, the camera sits in it):
 * the flames ahead of the seat only (at least the front-most), so the bonnet burns in view through
 * the windscreen and nothing stands at the lens. With the fire layer's near fade, the hint ("on fire,
 * get out before it blows"), the blast circle and the fuse sound, the player still knows to bail out.
 */
export function insideFlames(slots: readonly FlameSlot[]): FlameSlot[] {
  let ahead = slots.filter((f) => f.along > 0.05);
  if (!ahead.length && slots.length) ahead = [slots.reduce((a, b) => (b.along > a.along ? b : a))];
  // Out on the bonnet, past the near fade, where they rise into view over the dashboard.
  return ahead.map((f) => ({ ...f, along: Math.max(f.along, INSIDE_FX.bonnet), h: f.h * INSIDE_FX.height }));
}

/** First person inside the own burning vehicle: shares of the procedural flames and of the body's glow halo that stay, the least share of the length ahead of the middle a painted flame stands, and its height share (a flame a step from the eye looms). */
export const INSIDE_FX = { flames: 0.35, glow: 0.4, bonnet: 0.42, height: 0.65 } as const;

/** The loop frame (0..n-1) of a flame with `phase` at `t` seconds. */
export function loopFrame(n: number, t: number, phase: number, fps: number = FIRE_ART.fps): number {
  if (n <= 0) return 0;
  const k = Math.floor(t * fps + phase * n);
  return ((k % n) + n) % n;
}

/** The frame (0..n-1) of a one-shot sequence `age` seconds into a `life`: each frame once, the last held. */
export function seqFrame(n: number, age: number, life: number): number {
  if (n <= 0 || life <= 0) return 0;
  return Math.max(0, Math.min(n - 1, Math.floor((age / life) * n)));
}

/** A flame's size factor at `t`: a slight wobble round 1, its own phase. */
export function flameWobble(t: number, phase: number): number {
  return 1 + FIRE_ART.wobble * Math.sin(t * 7.3 + phase * 6.283) * Math.sin(t * 2.9 + phase * 3.1);
}

/**
 * The multiply tint for the painted smoke sheet that gives the stage's smoke colour: the sheet is
 * light grey (FIRE_ART.smokeValue), so the tint is the colour over that value, clamped. SMOKE_DARK
 * comes out as dark oil smoke, never black.
 */
export function smokeArtTint(color: number): number {
  const ch = (s: number) => Math.min(255, Math.round(((color >> s) & 255) / FIRE_ART.smokeValue));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
