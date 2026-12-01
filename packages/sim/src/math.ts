export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const approach = (v: number, target: number, step: number) =>
  v < target ? Math.min(v + step, target) : Math.max(v - step, target);
export const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const TAU = Math.PI * 2;
/** Smallest signed difference between two angles, in -PI..PI. */
export function angDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;
export const deg = (d: number) => (d * Math.PI) / 180;
