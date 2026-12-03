/** Aim modes, keyed by AIM_MODES id. Each returns the attack direction in radians. */
import { CAMERA } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import type { Game } from "../game";

export type AimImpl = (g: Game, range: number) => number;

const q: Entity[] = [];

/** Side view facing aim: up and down (in the air) override the facing direction. */
function facingDir(g: Game): number {
  const p = g.player;
  if (g.side) {
    if (g.input.moveY < -0.5) return -Math.PI / 2;
    if (g.input.moveY > 0.5 && !p.grounded) return Math.PI / 2;
    return p.facing > 0 ? 0 : Math.PI;
  }
  return p.dir;
}

/** Nearest visible hostile within range, or null. */
export function nearestHostile(g: Game, range: number): Entity | null {
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const near = g.spatial.query(p.x - range, py - range, p.x + range, py + range, q);
  let best: Entity | null = null;
  let bd = range * range;
  for (const t of near) {
    if (!t.alive || t.team !== Team.Hostile || t.spawnT > 0 || (t.kind !== "enemy" && t.kind !== "boss")) continue;
    if (t.flags & 128 /* Hidden */) continue;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    const d = (t.x - p.x) ** 2 + (ty - py) ** 2;
    if (d >= bd) continue;
    if (!g.grid.los(p.x, py, t.x, ty, 2 | 4 | 1)) continue;
    bd = d;
    best = t;
  }
  return best;
}

export const AIM_IMPLS: Record<string, AimImpl> = {
  facing: (g) => facingDir(g),
  twin_stick: (g) => {
    const { aimX, aimY } = g.input;
    if (aimX * aimX + aimY * aimY > 0.04) return Math.atan2(aimY, aimX);
    return facingDir(g);
  },
  auto: (g, range) => {
    const t = nearestHostile(g, Math.max(4, range));
    if (!t) return facingDir(g);
    const p = g.player;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    const py = g.side ? p.y - p.h / 2 : p.y;
    return Math.atan2(ty - py, t.x - p.x);
  },
};

/** F1: turn an entity to a look heading (InputFrame.look); `facing` follows its east-west sign. */
export function faceLook(e: Entity, look: number): void {
  e.dir = look;
  const c = Math.cos(look);
  if (Math.abs(c) > 0.1) e.facing = c > 0 ? 1 : -1;
}

/** Smallest signed difference between two angles. */
function angGap(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * F1: aim along the camera's heading. A hostile in sight inside CAMERA.assist of the
 * crosshair is aimed at instead (nearest to the line first), so a sprite seen side on is
 * not missed by a hair; otherwise the shot goes exactly where the camera looks.
 */
function lookAim(g: Game, look: number, range: number): number {
  const p = g.player;
  const r = Math.max(4, range);
  const near = g.spatial.query(p.x - r, p.y - r, p.x + r, p.y + r, q);
  let best = look;
  let bs: number = CAMERA.assist;
  for (const t of near) {
    if (!t.alive || t.team !== Team.Hostile || t.spawnT > 0 || (t.kind !== "enemy" && t.kind !== "boss")) continue;
    if (t.flags & 128 /* Hidden */) continue;
    const dx = t.x - p.x, dy = t.y - p.y;
    if (dx * dx + dy * dy > r * r) continue;
    const a = Math.atan2(dy, dx);
    const off = Math.abs(angGap(a, look));
    if (off > bs) continue;
    if (!g.grid.los(p.x, p.y, t.x, t.y, 2 | 4 | 1)) continue;
    bs = off;
    best = a;
  }
  return best;
}

export function aimDir(g: Game, range: number): number {
  // F1: with a chase or first-person camera the attack goes where the camera looks, in every aim mode.
  const look = g.input.look;
  if (look !== undefined && !g.side && Number.isFinite(look)) return lookAim(g, look, range);
  return (AIM_IMPLS[g.spec.player.aim] ?? AIM_IMPLS.facing!)(g, range);
}
