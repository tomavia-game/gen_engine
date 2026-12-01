/**
 * Shockwaves shared by brutes and bosses. They are ordinary hostile
 * projectiles (so they are drawn, collide with walls, respect the FAIR speed
 * cap and pass harmlessly through a dashing player):
 *
 * - side view: low waves that run along the floor; jump over them;
 * - top view: a ring of pellets expanding from a point; dash through it,
 *   outrun its range, or slip through as it thins out.
 */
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

/** Side view: one floor wave per direction in `dirs` (-1 left, 1 right) from x on the floor at floorY. */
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

/**
 * Top view (or a side-view burst): `n` pellets in a ring from (x, y), starting
 * at angle `offset`. `skip(a)` may leave angles out to open gaps.
 */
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
