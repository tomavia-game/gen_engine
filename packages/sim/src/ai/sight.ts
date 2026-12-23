import { GUARD_VIEW } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { angDiff } from "../math";
import { MASK } from "../world/grid";
import { centerY } from "./helpers";
import { mainTell } from "./kit";
import { guardsLook, lookDirs } from "./looks";

export const looksOut = (e: Entity, g: Game): boolean => !e.ai.wave && !(e.beh && !e.beh.off) && guardsLook(g.spec);

export function guardSees(e: Entity, g: Game, zone: number): boolean {
  if (e.ai.alert || e.hurtT < GUARD_VIEW.startleTicks) return true;
  if (!e.ai.see || !e.sight) return false;
  if (e.ai.pdist <= GUARD_VIEW.near) return true;
  return e.ai.pdist <= zone && Math.abs(angDiff(Math.atan2(e.ai.pdy, e.ai.pdx), e.sight.dir)) <= GUARD_VIEW.half;
}

const ENGAGED = new Set(["engage", "tell", "recover"]);

export function remember(e: Entity, before: string): void {
  e.ai.alert = ENGAGED.has(e.ai.st) || (before === "recover" && !!e.ai.alert);
}

export function watch(e: Entity, g: Game, zone: number): void {
  const y = centerY(g, e);
  const s = (e.sight ??= { dir: e.facing >= 0 ? 0 : Math.PI, half: GUARD_VIEW.half, range: zone, near: GUARD_VIEW.near, alert: false, rays: [] });
  s.range = zone;
  s.alert = !!e.ai.alert;
  if (s.alert) {
    if (e.ai.st === "engage" || e.ai.st === "tell") s.dir = mainTell(e)?.dir ?? (g.side ? (e.facing >= 0 ? 0 : Math.PI) : Math.atan2(e.ai.pdy, e.ai.pdx));
  } else if (e.ai.st === "return") turnTo(e, g, g.side ? (e.facing >= 0 ? 0 : Math.PI) : Math.atan2(e.vy, e.vx));
  else sweep(e, g, y, zone);
  e.dir = s.dir;
  rays(e, g, y, zone);
}

function sweep(e: Entity, g: Game, y: number, zone: number): void {
  const looks: number[] = (e.ai.looks ??= lookDirs(g.grid, e.x, y, zone, e.sight!.dir, e.mask));
  e.ai.look ??= 0;
  e.ai.lookT ??= GUARD_VIEW.hold * (1 - (e.id % 4) / 4);
  if (turnTo(e, g, looks[e.ai.look]!)) {
    e.ai.lookT -= g.dt;
    if (e.ai.lookT <= 0) {
      e.ai.look = (e.ai.look + 1) % looks.length;
      e.ai.lookT = GUARD_VIEW.hold;
    }
  }
  const across = Math.cos(e.sight!.dir);
  if (Math.abs(across) > 0.2) e.facing = across > 0 ? 1 : -1;
}

function turnTo(e: Entity, g: Game, to: number): boolean {
  const s = e.sight!;
  const left = angDiff(to, s.dir);
  const step = GUARD_VIEW.turn * g.dt;
  if (Math.abs(left) <= step) {
    s.dir = to;
    return true;
  }
  s.dir = angDiff(s.dir + Math.sign(left) * step, 0);
  return false;
}

function rays(e: Entity, g: Game, y: number, zone: number): void {
  const s = e.sight!;
  const ox = e.x - e.ai.postX;
  const oy = e.y - e.ai.postY;
  const c = ox * ox + oy * oy - zone * zone;
  s.rays.length = GUARD_VIEW.rays + 1;
  for (let i = 0; i <= GUARD_VIEW.rays; i++) {
    const a = s.dir + ((2 * i) / GUARD_VIEW.rays - 1) * s.half;
    const b = ox * Math.cos(a) + oy * Math.sin(a);
    const leash = s.alert ? zone : Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c)));
    s.rays[i] = Math.min(g.grid.castDist(e.x, y, a, zone, MASK.projectile), leash);
  }
}
