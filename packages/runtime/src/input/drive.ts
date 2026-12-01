/**
 * Driving controls. The vehicle model (S2, docs/OPENWORLD.md "Vehicles") steers by
 * direction: the move vector says where to go and how hard, the vehicle turns toward
 * it, and a vector pointing more than 135 degrees behind means reverse. That suits a
 * stick, but keyboard drivers expect W to accelerate, S to brake and reverse and A/D to
 * steer, and pad drivers expect the triggers. This module turns those into the
 * direction vector, relative to the vehicle's heading, so they mean the same thing in
 * the north-up 2D view and behind the 3D chase camera. Pure; tested in drive.test.ts.
 */
import type { RawControls } from "./core";
import type { Vec } from "./stick";

export const DRIVE_TUNING = {
  /** How far off the nose the steering target sits at full lock, radians (about 60 degrees). */
  steer: 1.05,
  /** Reversing: off the tail, kept under 45 degrees so the target stays "behind". */
  reverseSteer: 0.6,
  /** Analog trigger travel ignored (worn triggers rest a little open). */
  triggerDead: 0.08,
  /** Coasting (steering with no throttle) only turns a vehicle that is still rolling, tiles per second. */
  coastSpeed: 0.6,
  /** Least throttle while coasting, so a slow roll can still be steered. */
  coastFloor: 0.15,
} as const;

export interface DriveState {
  /** Vehicle heading in radians (EntityView.dir: 0 east, +pi/2 south). */
  heading: number;
  /** Current and top speed, tiles per second (VehicleView). */
  speed: number;
  maxSpeed: number;
}

/** Throttle -1 (full reverse) .. 1 and steer -1 (left) .. 1, from whichever device is driving. */
export interface DriveIntent {
  throttle: number;
  steer: number;
  source: "keyboard" | "triggers" | "touch";
}

/**
 * Which device is driving in heading-relative mode this tick, or null when the move
 * vector should be used as is (a stick pointing where to go: pad without triggers,
 * the touch steering stick).
 */
export function driveIntent(c: RawControls): DriveIntent | null {
  if (c.keyX !== 0 || c.keyY !== 0) return { throttle: -c.keyY, steer: c.keyX, source: "keyboard" };
  const rt = c.rt > DRIVE_TUNING.triggerDead ? c.rt : 0;
  const lt = c.lt > DRIVE_TUNING.triggerDead ? c.lt : 0;
  if (rt > 0 || lt > 0) return { throttle: rt - lt, steer: clamp1(c.padMove.x), source: "triggers" };
  if (c.touchBrake) return { throttle: -1, steer: clamp1(c.touchMove.x), source: "touch" };
  return null;
}

/**
 * The move vector (world directions, length = throttle) for a heading-relative intent.
 * Forward: the target swings off the nose toward the steer side, so holding a key keeps
 * the vehicle turning. Reverse: the target sits behind; steering right swings the tail
 * right, as a real car does. No throttle: a rolling vehicle coasts and steers; a
 * stopped one stays put.
 */
export function driveVector(intent: DriveIntent, d: DriveState): Vec {
  const t = clamp1(intent.throttle);
  const s = clamp1(intent.steer);
  let ang: number;
  let mag: number;
  if (t > 0) {
    ang = d.heading + s * DRIVE_TUNING.steer;
    mag = t;
  } else if (t < 0) {
    ang = d.heading + Math.PI - s * DRIVE_TUNING.reverseSteer;
    mag = -t;
  } else {
    if (s === 0 || d.speed < DRIVE_TUNING.coastSpeed) return { x: 0, y: 0 };
    ang = d.heading + s * DRIVE_TUNING.steer;
    mag = Math.max(DRIVE_TUNING.coastFloor, Math.min(1, d.maxSpeed > 0 ? d.speed / d.maxSpeed : 0));
  }
  return { x: Math.cos(ang) * mag, y: Math.sin(ang) * mag };
}

function clamp1(v: number): number {
  return Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
}
