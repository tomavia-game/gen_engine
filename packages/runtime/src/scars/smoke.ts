import { rng } from "../assets/hash";

const RATE = 2.6;
const REACH = 22;

export interface Puff {
  x: number;
  y: number;
  size: number;
  life: number;
  drift: number;
  shade: number;
}

export function scarSmoke(spots: readonly { x: number; y: number }[], emit: (p: Puff) => void): (dt: number, x: number, y: number) => void {
  const r = rng(91), owed = spots.map(() => r());
  return (dt, x, y) => {
    spots.forEach((s, i) => {
      if (Math.abs(s.x - x) > REACH || Math.abs(s.y - y) > REACH) return;
      owed[i]! += dt * RATE;
      while (owed[i]! >= 1) {
        owed[i]! -= 1;
        emit({ x: s.x + (r() - 0.5) * 0.7, y: s.y, size: 0.7 + r() * 0.7, life: 3.4 + r() * 2, drift: 0.25 + r() * 0.35, shade: r() });
      }
    });
  };
}
