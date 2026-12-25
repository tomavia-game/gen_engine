import type { GuardSight } from "@gen/spec";

export const SIGHT_CALM = 0xffd24a;
export const SIGHT_ALERT = 0xff4a36;
export const SIGHT_EDGE = 0x2a1606;

export function sightFan(s: GuardSight, x: number, y: number, share = 1): number[] {
  const out = [x, y];
  const n = s.rays.length - 1;
  s.rays.forEach((r, i) => {
    const a = s.dir + ((2 * i) / n - 1) * s.half;
    out.push(x + Math.cos(a) * r * share, y + Math.sin(a) * r * share);
  });
  return out;
}
