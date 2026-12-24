import type { Entity } from "../entity";
import type { Game } from "../game";
import { enemyShot } from "./helpers";

export const WAVE_R = 0.35;

export interface WaveOpts {
  dmg: number;
  element: string;
  speed: number;
  range: number;
  variant?: string;
}

export function floorWaves(e: Entity, g: Game, x: number, floorY: number, dirs: number[], o: WaveOpts): number {
  let n = 0;
  for (const d of dirs) {
    const s = enemyShot(e, g, d > 0 ? 0 : Math.PI, {
      x: x + d * 0.4, y: floorY - WAVE_R, r: WAVE_R, speed: o.speed, range: o.range, dmg: o.dmg, element: o.element, variant: o.variant ?? "shockwave", kb: 6,
    });
    if (s) n++;
  }
  return n;
}

export function ringWave(e: Entity, g: Game, x: number, y: number, n: number, offset: number, o: WaveOpts & { r?: number }, skip?: (a: number) => boolean): number {
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = offset + (i / n) * Math.PI * 2;
    if (skip && skip(a)) continue;
    const s = enemyShot(e, g, a, {
      x: x + Math.cos(a) * 0.3, y: y + Math.sin(a) * 0.3, r: o.r ?? 0.25, speed: o.speed, range: o.range, dmg: o.dmg, element: o.element, variant: o.variant ?? "shockwave", kb: 5,
    });
    if (s) k++;
  }
  return k;
}
