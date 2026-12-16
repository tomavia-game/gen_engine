/**
 * A ride stage in a world where no ride stands anywhere (issue #169, the peaceful sky-shepherd job of round B:
 * "Ride to the Long Bridge" and "Ride to Clover Shrine", timed, in a game with no starting ride and no traffic in
 * any district). The only mount there was the sky-goat the player tames in an early mission, and a tamed mount
 * the player leaves behind goes back home (`stableSteeds` in @gen/sim): a ride that begins districts away from
 * home began with no mount in reach, the timer ran out on the walk, and the bot proved the mission only on the
 * rare world seed where home lay on the way (2 of 10 seeds). The ladder then cut story missions.
 *
 * When the world parks nothing the player can take (no `open.startVehicle`, and no district whose traffic tier
 * parks one of its vehicles: the rule of `placeVehicles` in @gen/worldgen), a `drive` stage that does not already
 * spawn or give its vehicle, and that no earlier stage of its mission put the player on a ride for (a tame of a
 * steed, a drive, a vehicle given), gives the ride at its start (`give_vehicle`, parked beside the player): the
 * stage's own vehicle when its ref names one, else the most modest of the game's vehicles of the kind it asks for.
 *
 * Compile only: stored games keep the rides they were proved with.
 */
import { AMBIENT, type GameSpec, type Quest, type Vehicle } from "@gen/spec";

type Fix = (m: string) => void;

/** Whether the built world parks a vehicle the player can take (worldgen's `placeVehicles`: start ride, parked ones). */
export function worldParksARide(spec: GameSpec): boolean {
  if (spec.open?.startVehicle) return true;
  const vehicles = spec.vehicles ?? [];
  return spec.regions.some((r) => {
    if (!r.district) return false;
    if (Math.floor((AMBIENT.cars[r.district.traffic] ?? 0) / 2) <= 0) return false;
    return vehicles.some((v) => v.kind !== "boat" && !v.siren && v.traffic > 0 && (!v.regions.length || v.regions.includes(r.id)));
  });
}

/** True when an earlier stage of `q` (before `si`) leaves the player on or beside a ride. */
function rideBefore(spec: GameSpec, q: Quest, si: number): boolean {
  const steeds = new Set((spec.creatures ?? []).filter((c) => c.kind === "steed" && c.vehicle).map((c) => c.id));
  return q.stages.slice(0, si).some((st) =>
    st.objective.type === "drive" || (st.objective.type === "tame" && steeds.has(st.objective.ref))
    || [...(st.begin ?? []), ...st.then].some((a) => a.do === "give_vehicle" || a.do === "spawn_vehicle"));
}

function rideFor(spec: GameSpec, ref: string): Vehicle | undefined {
  const vehicles = (spec.vehicles ?? []).filter((v) => !v.siren && v.kind !== "boat");
  const own = vehicles.find((v) => v.id === ref);
  if (own) return own;
  const pool = ref ? vehicles.filter((v) => v.kind === ref) : vehicles;
  return [...pool].sort((a, b) => a.speed - b.speed || a.price - b.price || a.id.localeCompare(b.id))[0];
}

export function settleRides(spec: GameSpec, fix: Fix): void {
  if (!spec.open || worldParksARide(spec)) return;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "drive") return;
      if ((st.begin ?? []).some((a) => a.do === "give_vehicle" || a.do === "spawn_vehicle")) return;
      if (rideBefore(spec, q, si)) return;
      const v = rideFor(spec, o.ref);
      if (!v) return;
      st.begin = [...(st.begin ?? []), { do: "give_vehicle", ref: v.id, n: 1, at: "", text: "" }];
      fix(`mission ${q.id} stage ${si + 1}: no ride stands anywhere in the world (no starting ride, no parked ones); the stage gives ${v.id} beside the player at its start`);
    });
  }
}
