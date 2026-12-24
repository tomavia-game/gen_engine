import { FAIR, Flag, Tile } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import { setAnim, setFlag } from "../entity";
import type { Game } from "../game";
import { blocks, MASK } from "../world/grid";
import { fairShotSpeed } from "../stats";
import { centerY, halt, hop, steer, wander, WALK_OK, WALK_WALL, WALK_LEDGE, walkSide } from "./helpers";

export type Mark = Tell & { mark?: boolean };

export function markTell(e: Entity, shape: Tell["shape"], x: number, y: number, r: number, w: number, dir: number, dur: number): Tell {
  const tg: Mark = { shape, x, y, r, w, dir, t: 0, dur: Math.max(0.05, dur), el: 0, mark: true };
  e.telegraphs.push(tg);
  return tg;
}

export function expireMarks(e: Entity): void {
  const list = e.telegraphs as Mark[];
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.mark && list[i]!.el >= list[i]!.dur) list.splice(i, 1);
}

export function mainTell(e: Entity): Tell | undefined {
  for (const t of e.telegraphs as Mark[]) if (!t.mark) return t;
  return undefined;
}

export function dropMainTells(e: Entity): void {
  const list = e.telegraphs as Mark[];
  for (let i = list.length - 1; i >= 0; i--) if (!list[i]!.mark) list.splice(i, 1);
}

export function recover(e: Entity, g: Game, seconds: number): void {
  e.ai.st = "recover";
  e.ai.stT = Math.max(FAIR.minRecovery * 0.6, seconds);
  halt(e, g);
  setAnim(e, "idle");
}

export function recovering(e: Entity, g: Game): boolean {
  if (e.ai.st !== "recover") return false;
  e.ai.stT -= g.dt;
  if (g.side && e.gravity) e.vx *= 0.8;
  else {
    e.vx *= 0.8;
    e.vy *= 0.8;
  }
  if (e.ai.stT <= 0) e.ai.st = "idle";
  return true;
}

export function idleMove(e: Entity, g: Game, mul = 0.4): void {
  if (g.side) {
    if (e.gravity) {
      if (!e.grounded) return;
      if (walkSide(e, g, e.ai.dir || 1, e.ai.speed * mul) !== WALK_OK) e.ai.dir = -(e.ai.dir || 1);
      setAnim(e, "move");
    } else {
      e.vx = 0;
      e.vy = Math.sin(e.t * 2 + e.id) * 0.6;
      setAnim(e, "idle");
    }
  } else wander(e, g, e.ai.speed * mul);
}

export function approach(e: Entity, g: Game, tx: number, ty: number, speed: number, dropToTarget = true): void {
  if (g.side && e.gravity) {
    if (!e.grounded) return;
    const dx = tx - e.x;
    const dir = Math.abs(dx) < 0.3 ? 0 : Math.sign(dx);
    const r = walkSide(e, g, dir, speed);
    if (r === WALK_WALL && dir) {
      const ahead = Math.floor(e.x + dir * (e.w / 2 + 0.1));
      if (!g.grid.blocked(ahead, Math.floor(e.y - e.h - 1), e.mask) && !g.grid.blocked(ahead, Math.floor(e.y - 1.5), e.mask)) {
        hop(e, g);
        e.vx = dir * speed;
      }
    } else if (r === WALK_LEDGE && dropToTarget && ty > e.y + 0.5) e.vx = dir * speed;
    if (dir) e.facing = dir;
  } else steer(e, g, tx, ty, speed);
  setAnim(e, "move");
}

export function retreat(e: Entity, g: Game, speed: number): void {
  const d = e.ai.pdist || 1;
  if (g.side && e.gravity) {
    if (!e.grounded) return;
    const away = -Math.sign(e.ai.pdx) || 1;
    walkSide(e, g, away, speed);
    e.facing = -away;
  } else {
    steer(e, g, e.x - (e.ai.pdx / d) * 2.5, centerY(g, e) - (g.side ? 0 : (e.ai.pdy / d) * 2.5), speed);
    e.facing = e.ai.pdx >= 0 ? 1 : -1;
  }
  setAnim(e, "move");
}

export function facePlayer(e: Entity): void {
  e.facing = (e.ai.pdx ?? 0) >= 0 ? 1 : -1;
}

export const playerCY = (g: Game) => (g.side ? g.player.y - g.player.h / 2 : g.player.y);

export const maxShotSpeed = (g: Game) => fairShotSpeed(g.spec, 1e9);

export function floorBelow(g: Game, x: number, y: number, depth = 16): number {
  const c = Math.floor(x);
  for (let r = Math.max(0, Math.floor(y)); r < Math.floor(y) + depth && r < g.grid.h; r++) {
    const t = g.grid.at(c, r);
    if (t === Tile.Solid || t === Tile.Breakable || t === Tile.OneWay) {
      if (r === 0 || !blocks(g.grid.at(c, r - 1), 0)) return r;
    }
  }
  return NaN;
}

export function spotFree(g: Game, x: number, y: number, w: number, h: number, mask: number): boolean {
  const x0 = Math.floor(x - w / 2 + 0.02);
  const x1 = Math.floor(x + w / 2 - 0.02);
  const y0 = Math.floor((g.side ? y - h : y - h / 2) + 0.02);
  const y1 = Math.floor((g.side ? y : y + h / 2) - 0.02);
  for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) if (blocks(g.grid.at(c, r), mask)) return false;
  return true;
}

export function standSpot(g: Game, e: Entity, x: number, y: number): { x: number; y: number } | null {
  if (g.side && e.gravity) {
    const f = floorBelow(g, x, y - e.h);
    if (Number.isNaN(f) || !spotFree(g, x, f, e.w, e.h, e.mask)) return null;
    return { x, y: f };
  }
  for (let ring = 0; ring < 3; ring++) {
    const n = ring === 0 ? 1 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * ring * 0.7;
      const py = y + Math.sin(a) * ring * 0.7;
      const fy = g.side ? py + e.h / 2 : py;
      if (spotFree(g, px, fy, e.w, e.h, e.mask)) return { x: px, y: fy };
    }
  }
  return null;
}

export function setHidden(e: Entity, hidden: boolean, contact: number): void {
  setFlag(e, Flag.Hidden, hidden);
  e.dmg = hidden ? 0 : contact;
}

export function liveIds(g: Game, list: number[]): number {
  for (let i = list.length - 1; i >= 0; i--) {
    const x = g.get(list[i]!);
    if (!x || !x.alive) list.splice(i, 1);
  }
  return list.length;
}

export const enemyDef = (g: Game, e: Entity) => g.spec.enemies.find((x) => x.id === e.ref);

export function attackEvent(e: Entity, g: Game, kind: string, dir: number): void {
  g.emit({ t: "attack", id: e.id, weapon: e.ref, kind, x: e.x, y: centerY(g, e), dir, combo: 0 });
}

export function lineAim(e: Entity, g: Game): number {
  if (g.side && e.gravity) return (e.ai.pdx ?? 0) >= 0 ? 0 : Math.PI;
  return Math.atan2(e.ai.pdy ?? 0, e.ai.pdx ?? 1);
}

export function forceFlight(e: Entity): void {
  e.gravity = false;
  e.mask = MASK.flyer;
  setFlag(e, Flag.Flying, true);
}

export function unit(dx: number, dy: number): [number, number] {
  const d = Math.hypot(dx, dy);
  return d > 1e-6 ? [dx / d, dy / d] : [1, 0];
}
