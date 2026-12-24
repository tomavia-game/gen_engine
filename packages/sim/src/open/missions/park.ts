import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { kerbSpot, statsOf } from "../vehicles";
import { missions } from "./data";
import { missionDeps } from "./deps";

const DOOR_CLEAR = 1.5;
const ON_DOOR = 0.3;

export function markDelivered(g: Game): void {
  const v = missionDeps().vehicle(g);
  if (v) missions(g).park = v.id;
}

export function parkAt(g: Game, v: Entity, x: number, y: number): void {
  const st = statsOf(g, v);
  const doors = doorPoints(g);
  const half = (st?.size ?? 1) / 2;
  const byDoor = doors.some((d) => Math.abs(d.x - x) < half + d.r + ON_DOOR && Math.abs(d.y - y) < half + d.r + ON_DOOR);
  const spot = st && byDoor ? kerbSpot(g, g.area, st, x, y, doors) : null;
  v.x = spot?.x ?? x;
  v.y = spot?.y ?? y;
  if (spot) {
    v.dir = spot.dir;
    v.facing = Math.cos(spot.dir) < 0 ? -1 : 1;
  }
  v.vx = v.vy = 0;
}

export function tickPark(g: Game): void {
  const m = missions(g);
  const id = m.park ?? 0;
  if (!id) return;
  const v = g.get(id) as Entity | undefined;
  if (!v || !v.alive || v.gone) {
    m.park = 0;
    return;
  }
  if (missionDeps().vehicle(g)?.id === id) return;
  m.park = 0;
  const doors = doorPoints(g);
  const st = statsOf(g, v);
  if (!st) return;
  const half = st.size / 2;
  if (!doors.some((d) => Math.abs(d.x - v.x) < half + d.r + DOOR_CLEAR && Math.abs(d.y - v.y) < half + d.r + DOOR_CLEAR)) return;
  const spot = kerbSpot(g, g.area, st, v.x, v.y, doors);
  if (!spot) return;
  v.x = spot.x;
  v.y = spot.y;
  v.dir = spot.dir;
  v.facing = Math.cos(spot.dir) < 0 ? -1 : 1;
  v.vx = v.vy = 0;
}

export function doorPoints(g: Game): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (const ex of g.area.exits) out.push({ x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, r: Math.max(ex.rect.w, ex.rect.h) / 2 });
  for (const k in g.area.anchors) if (k.startsWith("door:")) out.push({ x: g.area.anchors[k]!.x, y: g.area.anchors[k]!.y, r: 0.5 });
  return out;
}
