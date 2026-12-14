/**
 * Rams in a chase (docs/OPENWORLD.md, "Missions": chase). A chased vehicle runs at
 * MISSION.chaseShare of the top speed of whatever the player drives, so the player gains on
 * it, but only slowly: the closing speed from behind stays far under VEHICLE.crashSpeed, and
 * crash damage alone never wrecks it. A chase taken on a slow bike with no gun in hand was
 * then lost whatever the player did (round A, ringside-couriers-04). So in a chase every ram
 * of the target by the player's vehicle counts: MISSION.chaseRams rams wreck it, whatever its
 * toughness and whatever the player drives. Crash damage, gunfire and its own crashes come on
 * top. The rule is the chase's, not the vehicles': nothing else hits harder.
 */
import { MISSION } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { damageVehicle, playerVehicle } from "../vehicles";
import type { StageData } from "./data";

/** Contact slack (tiles) between the two vehicles' boxes for a ram. */
const TOUCH = 0.35;

/**
 * One playing tick of a running chase: count a ram of a chased vehicle by the player's vehicle. Missions tick
 * after the vehicles moved and collided, so on the tick of a hit the two have already bounced apart: the ram
 * is judged by how fast the player was closing on the target the tick before they touched.
 */
export function ramChased(g: Game, s: StageData, targets: readonly Entity[]): void {
  const me = playerVehicle(g);
  const was = s.c.ramClose ?? 0;
  s.c.ramClose = 0;
  if (!me) return;
  for (const e of targets) {
    if (e.kind !== "vehicle" || e.hp <= 0) continue;
    const dx = e.x - me.x;
    const dy = e.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // The closing speed along the line between them, counted only while the player drives at it (a target
    // backing into a parked player is no ram).
    const closing = ((me.vx - e.vx) * dx + (me.vy - e.vy) * dy) / d;
    const mine = (me.vx * dx + me.vy * dy) / d;
    // Boxes touch: the larger side of each as its size (the vehicles collide as squares, collide.ts).
    const reach = (Math.max(me.w, me.h) + Math.max(e.w, e.h)) / 2 + TOUCH;
    const touch = Math.abs(dx) <= reach && Math.abs(dy) <= reach;
    if (!touch) {
      if (d < reach * 4) s.c.ramClose = Math.max(s.c.ramClose ?? 0, Math.min(closing, mine));
      continue;
    }
    const now = g.d.state.tick;
    if (was < MISSION.chaseRamSpeed || now - (s.c.ramT ?? -1e9) < MISSION.chaseRamGap * 60) continue;
    s.c.ramT = now;
    s.c.rams = (s.c.rams ?? 0) + 1;
    damageVehicle(g, e, Math.ceil(e.maxHp / MISSION.chaseRams), me.id);
    return;
  }
}
