/**
 * The words of engine-written lines about vehicles (VEHICLE_WORDS in @gen/spec): "Drive to"
 * with a car, "Ride to" on a mount, "Sail to" in a boat; "get in" or "get on". Every line
 * the sim writes about driving, getting in or out or staying in takes them from here.
 */
import { Flag, gameVehicleWords, vehicleKindOf, vehicleWords, type VehicleWords } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";

/** The kind of vehicle the player is in now, or "" on foot (read from the entities, so it is current mid-step). */
function seatKind(g: Game): string {
  if (!(g.player.flags & Flag.Driving)) return "";
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "vehicle" && !e.gone && e.ai.drv === "player") return vehicleKindOf(g.spec, e.ref);
  return "";
}

/**
 * The words for vehicle `ref` (a vehicle id or kind) when it names one; else for the one
 * the player is in; else for what the game has (gameVehicleWords).
 */
export function rideWords(g: Game, ref = ""): VehicleWords {
  const kind = vehicleKindOf(g.spec, ref);
  if (kind) return vehicleWords(kind);
  return gameVehicleWords(g.spec, seatKind(g));
}
