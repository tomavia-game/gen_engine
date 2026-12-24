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
      if (e.ai.drv !== "ai" && e.ai.drv !== "player") {
        e.ai.drv = "ai";
        e.flags |= Flag.Driving;
      }
      const c = orders(e) as { m?: string; tx?: number; ty?: number; share?: number } | undefined;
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

export function removeSpawned(g: Game, e: Entity): void {
  if (e.kind === "vehicle") removeVehicle(g, e);
  else g.remove(e);
}

export function dropStoredSpawns(g: Game, quest: string, stage: number): void {
  for (const rec of [...vdata(g).dyn]) {
    if (rec.live || rec.ai?.owMission !== quest) continue;
    if (stage >= 0 && rec.ai.owStage !== stage) continue;
    dropDyn(g, rec.id);
  }
}
