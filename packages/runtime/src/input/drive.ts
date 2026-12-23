import type { RawControls } from "./core";
import type { Vec } from "./stick";

export const DRIVE_TUNING = {
  steer: 1.05,
  reverseSteer: 0.6,
  triggerDead: 0.08,
  coastSpeed: 0.6,
  coastFloor: 0.15,
} as const;

export interface DriveState {
  heading: number;
  speed: number;
  maxSpeed: number;
}

export interface DriveIntent {
  throttle: number;
  steer: number;
  source: "keyboard" | "triggers" | "touch";
}

export function driveIntent(c: RawControls): DriveIntent | null {
  if (c.keyX !== 0 || c.keyY !== 0) return { throttle: -c.keyY, steer: c.keyX, source: "keyboard" };
  const rt = c.rt > DRIVE_TUNING.triggerDead ? c.rt : 0;
  const lt = c.lt > DRIVE_TUNING.triggerDead ? c.lt : 0;
  if (rt > 0 || lt > 0) return { throttle: rt - lt, steer: clamp1(c.padMove.x), source: "triggers" };
  if (c.touchBrake) return { throttle: -1, steer: clamp1(c.touchMove.x), source: "touch" };
  return null;
}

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
