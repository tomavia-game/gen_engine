/** Aim modes, keyed by AIM_MODES id. Each returns the attack direction in radians. */
import { CAMERA } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import { FEEL } from "../feel";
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

/** Radius of a shot for the "would it hit anyway" test of the soft lock (projectiles.ts default). */
const SHOT_R = 0.18;
const assistQ: Entity[] = [];

/**
 * Top-view soft lock (docs/feedback/research/mechanics-reference.md 3.3 #1-2): an attack aimed
 * within FEEL.aimAssistDeg of a hostile in sight and in range goes to the hostile nearest the aim
 * line. An aim line that already meets something the attack can hit (an enemy, a pylon, a crate, a
 * car, a passer-by) is kept as it is, so a deliberate shot at a pylon beside the boss still hits the
 * pylon. Never through walls. Side view keeps its eight-way aim; the `auto` mode already locks.
 */
function softLock(g: Game, dir: number, range: number): number {
  if (FEEL.aimAssistDeg <= 0) return dir;
  const p = g.player;
  const r = Math.max(4, range);
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const near = g.spatial.query(p.x - r - 2, p.y - r - 2, p.x + r + 2, p.y + r + 2, assistQ);
  let best = dir;
  let bs = (FEEL.aimAssistDeg * Math.PI) / 180;
  for (const t of near) {
    if (t === p || !t.alive || t.gone || t.team === Team.Player || t.flags & 128 /* Hidden */) continue;
    const foe = (t.kind === "enemy" || t.kind === "boss") && t.team === Team.Hostile && t.spawnT <= 0;
    const target = foe || t.kind === "vehicle" || t.kind === "ped" || (t.kind === "object" && !!t.obj?.hittable);
    if (!target) continue;
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const tr = Math.max(t.w, t.h) * 0.5;
    const along = dx * c + dy * s;
    // Already on the line: the attack goes where it is aimed.
    if (along > 0 && along <= r + tr && Math.abs(-dx * s + dy * c) <= tr + SHOT_R && g.grid.los(p.x, p.y, t.x, t.y, 2 | 4 | 1)) return dir;
    if (!foe || dx * dx + dy * dy > r * r) continue;
    const a = Math.atan2(dy, dx);
    const off = Math.abs(angGap(a, dir));
    if (off > bs || !g.grid.los(p.x, p.y, t.x, t.y, 2 | 4 | 1)) continue;
    bs = off;
    best = a;
  }
  return best;
}

export function aimDir(g: Game, range: number): number {
  // F1: with a chase or first-person camera the attack goes where the camera looks, in every aim mode.
  const look = g.input.look;
  if (look !== undefined && !g.side && Number.isFinite(look)) return lookAim(g, look, range);
  const mode = g.spec.player.aim;
  const dir = (AIM_IMPLS[mode] ?? AIM_IMPLS.facing!)(g, range);
  return g.side || mode === "auto" ? dir : softLock(g, dir, range);
}
