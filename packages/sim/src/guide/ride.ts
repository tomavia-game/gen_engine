import { Flag, gameVehicleWords, vehicleKindOf, vehicleWords, type VehicleWords } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";

function seatKind(g: Game): string {
  if (!(g.player.flags & Flag.Driving)) return "";
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "vehicle" && !e.gone && e.ai.drv === "player") return vehicleKindOf(g.spec, e.ref);
  return "";
}

export function rideWords(g: Game, ref = ""): VehicleWords {
  const kind = vehicleKindOf(g.spec, ref);
  if (kind) return vehicleWords(kind);
  return gameVehicleWords(g.spec, seatKind(g));
}
