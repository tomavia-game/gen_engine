/**
 * Connects missions to the vehicle system (S2), which has landed: the player's vehicle,
 * wrecks, and route driving for chase targets. The wanted level (S3) still comes from
 * state.open.wanted through the default in deps.ts.
 */
import { Flag } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { driveTo, dropDyn, orders, park, playerVehicle, removeVehicle, vdata, vehicleStats, wrecking } from "../vehicles";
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
      // A mission vehicle spawned without a crew (spawn_vehicle with no driver named) is driven all the same:
      // the vehicle AI follows orders only for a driven vehicle, and a chase target that never moves is a
      // parked car the player has to shove across town, not a chase.
      if (e.ai.drv !== "ai" && e.ai.drv !== "player") {
        e.ai.drv = "ai";
        e.flags |= Flag.Driving;
      }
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

/**
 * Forget the vehicles a stage spawned that are stored, not live: the player failed or gave up the stage in another
 * area (inside a building), so its runner or van sits in the vehicle system's records of the open area with the
 * stage's tag, and would come back beside the one a retry makes (issue #1). `stage` -1: every stage of the quest.
 */
export function dropStoredSpawns(g: Game, quest: string, stage: number): void {
  for (const rec of [...vdata(g).dyn]) {
    if (rec.live || rec.ai?.owMission !== quest) continue;
    if (stage >= 0 && rec.ai.owStage !== stage) continue;
    dropDyn(g, rec.id);
  }
}
