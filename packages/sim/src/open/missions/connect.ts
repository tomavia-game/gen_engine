/**
 * Connects missions to the vehicle system (S2), which has landed: the player's vehicle,
 * wrecks, and route driving for chase targets. The wanted level (S3) still comes from
 * state.open.wanted through the default in deps.ts.
 */
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { driveTo, orders, park, playerVehicle, removeVehicle, vehicleStats, wrecking } from "../vehicles";
import { setMissionDeps } from "./deps";

export function connectVehicles(): void {
  setMissionDeps({
    vehicle(g) {
      const v = playerVehicle(g);
      return v ? { id: v.id, ref: v.ref, kind: vehicleStats(g.spec, v.ref)?.kind ?? "" } : null;
    },
    wrecked(_g, e) {
      return !e.alive || e.gone || e.hp <= 0 || (e.kind === "vehicle" && wrecking(e));
    },
    driveTo(g, e, x, y, share = 1) {
      if (e.kind !== "vehicle") return false;
      const c = orders(e) as { m?: string; tx?: number; ty?: number; share?: number } | undefined;
      // Order the route once; the vehicle AI follows it along the roads. A new speed share keeps the route.
      if (c?.m !== "route" || c.tx !== x || c.ty !== y) driveTo(g, e, x, y, share);
      else if (Math.abs((c.share ?? 1) - share) > 0.01) c.share = share;
      return true;
    },
    hold(_g, e) {
      if (e.kind !== "vehicle") return false;
      if ((orders(e) as { m?: string } | undefined)?.m !== "park") park(e);
      return true;
    },
  });
}

/** Remove an entity a stage spawned: vehicles through the vehicle system, so its saved record goes too. */
export function removeSpawned(g: Game, e: Entity): void {
  if (e.kind === "vehicle") removeVehicle(g, e);
  else g.remove(e);
}
