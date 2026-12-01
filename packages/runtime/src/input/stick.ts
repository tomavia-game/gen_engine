/** Stick maths shared by gamepad and touch sticks. Pure functions. */

export interface Vec {
  x: number;
  y: number;
}

/**
 * Radial dead zone with rescaling: magnitudes below `inner` read as zero, the
 * rest is remapped so output rises smoothly from 0 at `inner` to 1 at `outer`.
 * Radial (not per-axis) so diagonals are not snapped to cardinal directions,
 * and rescaled so there is no jump in speed at the edge of the dead zone.
 */
export function radialDeadZone(x: number, y: number, inner: number, outer = 1): Vec {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const mag = Math.hypot(x, y);
  if (mag <= inner || mag === 0) return { x: 0, y: 0 };
  const span = Math.max(1e-6, outer - inner);
  const scaled = Math.min(1, (mag - inner) / span);
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

/** Clamp a vector to the unit circle, preserving direction. */
export function clampUnit(x: number, y: number): Vec {
  const mag = Math.hypot(x, y);
  if (mag <= 1) return { x, y };
  return { x: x / mag, y: y / mag };
}

/** Dominant cardinal direction of a stick, or null inside `threshold`. Used for menu navigation. */
export function stickDir(x: number, y: number, threshold: number): "up" | "down" | "left" | "right" | null {
  if (Math.hypot(x, y) < threshold) return null;
  if (Math.abs(x) > Math.abs(y)) return x < 0 ? "left" : "right";
  return y < 0 ? "up" : "down";
}
