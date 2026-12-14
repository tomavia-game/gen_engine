/**
 * Shared pieces for the boss patterns: the arena rectangle, floors, shots at
 * the FAIR cap, multi-telegraph tells, and player geometry. Patterns keep all
 * state in `b.boss.pat` as plain data.
 */
import { SIDE, TOP, t5, type BossAttack, type Telegraph } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import type { Game } from "../game";
import { centerY, enemyShot } from "../ai/helpers";
import { floorBelow, maxShotSpeed } from "../ai/kit";
import type { ShotOpts } from "../combat/projectiles";
import { AREA_SHAPES, atkDamage, bossTellStart } from "./helpers";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The fight's arena (the boss room), else the whole area. */
export function arenaOf(b: Entity, g: Game): Rect {
  return b.boss?.arena ?? { x: 0, y: 0, w: g.area.w, h: g.area.h };
}

/** Side view: the floor under the boss (its feet when grounded). */
export function bossFloor(b: Entity, g: Game): number {
  if (b.gravity && b.grounded) return b.y;
  const f = floorBelow(g, b.x, b.y - 0.1, 40);
  return Number.isNaN(f) ? b.y : f;
}

/** Side view: the floor at x inside the arena (searching down from the arena top). */
export function arenaFloor(b: Entity, g: Game, x: number): number {
  const a = arenaOf(b, g);
  const f = floorBelow(g, x, a.y, a.h + 2);
  return Number.isNaN(f) ? a.y + a.h : f;
}

/** Keep a point inside the arena with a margin. */
export function clampToArena(b: Entity, g: Game, x: number, y: number, m = 1): [number, number] {
  const a = arenaOf(b, g);
  return [Math.max(a.x + m, Math.min(a.x + a.w - m, x)), Math.max(a.y + m, Math.min(a.y + a.h - m, y))];
}

/** Player width (the unit of FAIR.minGapBodies) and body height. */
export const playerW = (g: Game) => (g.side ? SIDE.bodyW : TOP.bodyW);
export const playerH = (g: Game) => (g.side ? SIDE.bodyH : TOP.bodyH);
export const playerSpeed = (g: Game) => (g.side ? t5(SIDE.runSpeed, g.spec.player.speed) : t5(TOP.moveSpeed, g.spec.player.speed));
export const pcy = (g: Game) => (g.side ? g.player.y - g.player.h / 2 : g.player.y);

/** Projectile speed for an attack: faster with its speed tier, never above the FAIR cap. */
export function atkShotSpeed(g: Game, atk: BossAttack, base: number, perTier: number): number {
  return Math.min(maxShotSpeed(g), base + perTier * (atk.speed - 1));
}

/** A boss shot carrying the attack's damage and element, allowed up to the FAIR cap. */
export function bossShot(b: Entity, g: Game, atk: BossAttack, dir: number, o: Partial<ShotOpts>): Entity | null {
  const keep = b.shotSpeed;
  b.shotSpeed = maxShotSpeed(g);
  const s = enemyShot(b, g, dir, { dmg: atkDamage(g, b, atk), element: atk.element, variant: b.ref, ...o });
  b.shotSpeed = keep;
  return s;
}

/** Start several telegraphs that share one duration (the area floor when any of them marks an area); returns the first. */
export function tellMany(g: Game, b: Entity, atk: BossAttack, list: Array<[Telegraph["shape"], number, number, number, number, number]>, mul = 1): Tell | undefined {
  let first: Tell | undefined;
  const area = list.some(([shape]) => AREA_SHAPES.has(shape));
  for (const [shape, x, y, r, w, dir] of list) {
    const t = bossTellStart(g, b, atk, shape, x, y, r, w, dir, mul, area);
    first ??= t;
  }
  return first;
}

/** End every real telegraph and open the delivery window. */
export function endAll(b: Entity, window: number): void {
  const list = b.telegraphs as Array<Tell & { mark?: boolean }>;
  for (let i = list.length - 1; i >= 0; i--) if (!list[i]!.mark) list.splice(i, 1);
  b.armedT = Math.max(b.armedT, window);
}

/** The boss body centre. */
export const bcy = (g: Game, b: Entity) => centerY(g, b);
