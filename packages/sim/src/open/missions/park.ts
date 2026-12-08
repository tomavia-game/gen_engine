/**
 * A vehicle delivered by a steal or drive stage stops at the destination, which is
 * usually a giver's door. Left there it blocked the way in (#16). Once the player is out
 * of it, a delivered vehicle standing by a door is moved to the kerb nearby, clear of
 * every door of the area.
 */
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { kerbSpot, statsOf } from "../vehicles";
import { missions } from "./data";
import { missionDeps } from "./deps";

/** Tiles between a parked vehicle's box and a door trigger or a door's arrival point. */
const DOOR_CLEAR = 1.5;

/** Remember the vehicle the player delivered in. */
export function markDelivered(g: Game): void {
  const v = missionDeps().vehicle(g);
  if (v) missions(g).park = v.id;
}

/** Each playing tick: move a delivered vehicle off the door once the player has got out. */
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
  // Door points as taken spots: the kerb found keeps the vehicle's box clear of each.
  const spot = kerbSpot(g, g.area, st, v.x, v.y, doors);
  if (!spot) return;
  v.x = spot.x;
  v.y = spot.y;
  v.dir = spot.dir;
  v.facing = Math.cos(spot.dir) < 0 ? -1 : 1;
  v.vx = v.vy = 0;
}

/** Centres of the area's exits and door arrival points, with their half-extent. */
function doorPoints(g: Game): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (const ex of g.area.exits) out.push({ x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, r: Math.max(ex.rect.w, ex.rect.h) / 2 });
  for (const k in g.area.anchors) if (k.startsWith("door:")) out.push({ x: g.area.anchors[k]!.x, y: g.area.anchors[k]!.y, r: 0.5 });
  return out;
}
