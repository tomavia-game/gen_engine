import { CAMERA } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";

export type AimImpl = (g: Game, range: number) => number;

const q: Entity[] = [];

function facingDir(g: Game): number {
  const p = g.player;
  if (g.side) {
    if (g.input.moveY < -0.5) return -Math.PI / 2;
    if (g.input.moveY > 0.5 && !p.grounded) return Math.PI / 2;
    return p.facing > 0 ? 0 : Math.PI;
  }
  return p.dir;
}

export function nearestHostile(g: Game, range: number): Entity | null {
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const near = g.spatial.query(p.x - range, py - range, p.x + range, py + range, q);
  let best: Entity | null = null;
  let bd = range * range;
  for (const t of near) {
    if (!t.alive || t.team !== Team.Hostile || t.spawnT > 0 || (t.kind !== "enemy" && t.kind !== "boss")) continue;
    if (t.flags & 128 ) continue;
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

export function faceLook(e: Entity, look: number): void {
  e.dir = look;
  const c = Math.cos(look);
  if (Math.abs(c) > 0.1) e.facing = c > 0 ? 1 : -1;
}

function angGap(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lookAim(g: Game, look: number, range: number): number {
  const p = g.player;
  const r = Math.max(4, range);
  const near = g.spatial.query(p.x - r, p.y - r, p.x + r, p.y + r, q);
  let best = look;
  let bs: number = CAMERA.assist;
  for (const t of near) {
    if (!t.alive || t.team !== Team.Hostile || t.spawnT > 0 || (t.kind !== "enemy" && t.kind !== "boss")) continue;
    if (t.flags & 128 ) continue;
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

const SHOT_R = 0.18;
const assistQ: Entity[] = [];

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
    if (t === p || !t.alive || t.gone || t.team === Team.Player || t.flags & 128 ) continue;
    const foe = (t.kind === "enemy" || t.kind === "boss") && t.team === Team.Hostile && t.spawnT <= 0;
    const target = foe || t.kind === "vehicle" || t.kind === "ped" || (t.kind === "object" && !!t.obj?.hittable);
    if (!target) continue;
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const tr = Math.max(t.w, t.h) * 0.5;
    const along = dx * c + dy * s;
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
  const look = g.input.look;
  if (look !== undefined && !g.side && Number.isFinite(look)) return lookAim(g, look, range);
  const mode = g.spec.player.aim;
  const dir = (AIM_IMPLS[mode] ?? AIM_IMPLS.facing!)(g, range);
  return g.side || mode === "auto" ? dir : softLock(g, dir, range);
}
