/**
 * Pure helpers for the open world's small feedback effects (docs/feedback/streams/b-visuals.md,
 * the open3d rest): where a skidding vehicle leaves marks, how a crash scales and aims, the
 * mark on the player's own parked vehicle, the felled tree's fall, the first-person status
 * tint at the screen edge and the hands' reload motion. No three.js here, so each is tested
 * headless; the renderer code over them stays thin.
 */
import { Flag } from "@gen/spec";

/* ---------------------------------------------------------------- skid marks */

/** Skid marks kept at once by quality, how long one holds at full strength and then fades (seconds). */
export const SKID = {
  cap: { high: 32, low: 14 } as const,
  holdS: 7,
  fadeS: 5,
  /** Darkness of a fresh mark, 0..1. */
  alpha: 0.6,
  /** Mark length behind a rear wheel, tiles, at and above `fullSpeed`. */
  len: 2.4,
  fullSpeed: 14,
  /** Width of one tyre's mark, tiles. */
  width: 0.26,
} as const;

export interface SkidMark {
  /** Centre of the mark. */
  x: number;
  y: number;
  /** Heading of the mark (sim radians). */
  dir: number;
  /** Length and width, tiles. */
  len: number;
  wid: number;
}

/**
 * The marks a skid leaves: one per rear tyre (one for a bike), each a short streak from the
 * wheel back along the heading. `L, W` are the vehicle's length and width; `speed` tiles per
 * second (shorter streaks when slow). Boats, hover craft and mounts leave none.
 */
export function skidMarks(x: number, y: number, dir: number, L: number, W: number, kind: string, speed: number): SkidMark[] {
  if (kind === "boat" || kind === "hover" || kind === "mount") return [];
  const hx = Math.cos(dir), hy = Math.sin(dir), rx = -hy, ry = hx;
  const k = Math.max(0.35, Math.min(1, Math.abs(speed) / SKID.fullSpeed));
  const len = SKID.len * k;
  // Rear axle a little in from the back; the streak runs behind it.
  const back = -L * 0.32 - len * 0.5;
  const sides = kind === "bike" ? [0] : [-(W / 2 - 0.22), W / 2 - 0.22];
  return sides.map((s) => ({ x: x + hx * back + rx * s, y: y + hy * back + ry * s, dir, len, wid: SKID.width }));
}

/** The rear tyres' contact points, for the tyre smoke. */
export function rearWheels(x: number, y: number, dir: number, L: number, W: number, kind: string): { x: number; y: number }[] {
  const hx = Math.cos(dir), hy = Math.sin(dir), rx = -hy, ry = hx;
  const sides = kind === "bike" ? [0] : [-(W / 2 - 0.22), W / 2 - 0.22];
  return sides.map((s) => ({ x: x - hx * L * 0.32 + rx * s, y: y - hy * L * 0.32 + ry * s }));
}

/* --------------------------------------------------------------------- crash */

export interface CrashLook {
  /** 0..1 by impact speed. */
  k: number;
  sparks: number;
  dust: number;
  /** Spark speed, tiles per second. */
  speed: number;
  /** Unit direction the sparks fly (toward what was hit), or null for all around. */
  aim: { x: number; y: number } | null;
  /** Where the sparks start: the vehicle's front at the contact, half a tile toward it. */
  at: { x: number; y: number };
  /** Camera trauma: only for the player's own vehicle; others shake nothing. */
  trauma: number;
}

/** How a crash looks: more sparks and dust for a harder hit, sparks thrown toward what was hit. */
export function crashLook(x: number, y: number, speed: number, own: boolean, nx?: number, ny?: number): CrashLook {
  const k = Math.max(0, Math.min(1, speed / 20));
  const l = nx !== undefined && ny !== undefined ? Math.hypot(nx, ny) : 0;
  const aim = l > 0.01 ? { x: nx! / l, y: ny! / l } : null;
  return {
    k,
    sparks: 4 + Math.round(k * 14),
    dust: 3 + Math.round(k * 8),
    speed: 4 + k * 7,
    aim,
    at: aim ? { x: x + aim.x * 0.5, y: y + aim.y * 0.5 } : { x, y },
    // The sim also sends a shake for the player's own hard crashes (collide.ts); this is the light kick under it.
    trauma: own ? 0.06 + k * 0.14 : 0,
  };
}

/* ------------------------------------------------------- the own vehicle mark */

/**
 * Colour of the ground ring under the player's own parked vehicle: the palette accent, unless it
 * is a red (which reads as a hostile mark), then a friendly cyan.
 */
export function ownMarkColor(accent: number): number {
  const r = (accent >> 16) & 255, g = (accent >> 8) & 255, b = accent & 255;
  const reddish = r > 120 && r > g * 1.45 && r > b * 1.45;
  const dull = Math.max(r, g, b) < 70;
  return reddish || dull ? 0x7dd3fc : accent;
}

/** Whether a vehicle gets the own-vehicle mark: owned by the player, not the one being driven, not a hulk. */
export function ownMarked(flags: number, isDriven: boolean): boolean {
  return (flags & Flag.Owned) !== 0 && !isDriven && (flags & (Flag.Wrecked | Flag.Wrecking)) === 0;
}

/** Seconds between the soft pulses that ring the own vehicle. */
export const OWN_PULSE_S = 1.6;

/* --------------------------------------------------------------- felled tree */

/** Seconds a felled tree takes to tip over and sink away; the dust bursts where it lands. */
export const TREE_FALL_S = 0.85;
export const TREE_LAND_AT = 0.6;

/**
 * The falling tree at `t` seconds: `lean` (sideways shear per unit height, the card's top swings
 * over), `hk` (height multiplier, so the trunk keeps about its length while it tips), `sink`
 * (fraction of its height sunk into the ground after it lands), `shade` (darkening as it goes).
 * `done` once it is gone.
 */
export function treeFall(t: number): { lean: number; hk: number; sink: number; shade: number; done: boolean } {
  if (t >= TREE_FALL_S) return { lean: 0, hk: 0, sink: 1, shade: 0, done: true };
  const f = Math.min(1, t / TREE_LAND_AT);
  const lean = 2.6 * f * f;
  const hk = 1 / Math.sqrt(1 + lean * lean);
  const after = t > TREE_LAND_AT ? (t - TREE_LAND_AT) / (TREE_FALL_S - TREE_LAND_AT) : 0;
  return { lean, hk, sink: after, shade: 1 - 0.55 * after, done: false };
}

/* ------------------------------------------------- first-person status tint */

export interface EdgeTint {
  color: number;
  /** Strength 0..1 at the very edge of the screen. */
  a: number;
  /** Sideways jitter of the tint in screen fractions (the shock's buzz). */
  jitter: number;
}

/**
 * The tint at the screen edge in first person for the player's status (the body that shows it in
 * the other cameras is hidden): burning an orange flicker, shocked (stunned) a yellow buzz,
 * poisoned a slow green pulse, chilled a still blue frost. One at a time, in that order. `t` is
 * seconds of renderer time.
 */
export function statusEdge(flags: number, stunned: boolean, t: number): EdgeTint | null {
  if (flags & Flag.Burning) return { color: 0xff7a24, a: 0.42 + 0.12 * Math.sin(t * 17) + 0.06 * Math.sin(t * 41), jitter: 0 };
  if (stunned) return { color: 0xffe14a, a: 0.32 + 0.1 * (Math.sin(t * 53) > 0 ? 1 : 0), jitter: 0.012 * Math.sin(t * 61) };
  if (flags & Flag.Poisoned) return { color: 0x7ee04a, a: 0.3 + 0.08 * Math.sin(t * 3.2), jitter: 0 };
  if (flags & Flag.Chilled) return { color: 0x9fdcff, a: 0.38, jitter: 0 };
  return null;
}

/* ------------------------------------------------------------- hands reload */

/** Seconds the hands take to dip, and to come back up after the reload ends. */
export const RELOAD = { downS: 0.22, upS: 0.3, maxS: 2.5 } as const;

/**
 * The hands' reload dip, 0 (at rest) .. 1 (fully down, tilted toward the body): down over
 * `downS` after the reload starts, held while it lasts (at most `maxS`), up over `upS` once it
 * ends (`doneAge` seconds since "reloaded", or null while still reloading).
 */
export function reloadDip(age: number, doneAge: number | null): number {
  const down = Math.min(1, age / RELOAD.downS);
  const ease = (v: number) => v * v * (3 - 2 * v);
  if (doneAge === null) return age > RELOAD.maxS + RELOAD.upS ? 0 : age > RELOAD.maxS ? ease(1 - (age - RELOAD.maxS) / RELOAD.upS) : ease(down);
  return ease(down) * ease(Math.max(0, 1 - doneAge / RELOAD.upS));
}
