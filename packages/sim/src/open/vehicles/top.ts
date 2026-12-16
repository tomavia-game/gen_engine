/**
 * The drive floor (#131: a low-tier heavy truck was no faster than running): while the player drives,
 * a vehicle that drives on land tops out at least VEHICLE.minOverSprint times the game's sprint speed.
 * Pure and spec-only; stats.ts applies it to the player's vehicle.
 */
import { SIM_DRIVE_FLOOR, TOP, VEHICLE, type GameSpec, type Vehicle } from "@gen/spec";

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

type KindRow = (typeof VEHICLE.kind)[keyof typeof VEHICLE.kind];

export const kindRow = (kind: string): KindRow => (VEHICLE.kind as Record<string, KindRow>)[kind] ?? VEHICLE.kind.car;

/** Top speed from the tiers alone, tiles per second (what mission timers are set from). */
export function tierTop(def: Pick<Vehicle, "kind" | "speed">): number {
  return tier(VEHICLE.topSpeed, def.speed) * kindRow(def.kind).speed;
}

/** The player's on-foot sprint speed from the spec's speed tier, tiles per second (upgrades not counted). */
export function sprintSpeed(spec: GameSpec): number {
  return tier(TOP.moveSpeed, spec.player.speed) * TOP.sprintMul;
}

/** The least top speed a vehicle of `kind` has in this game: 0 for boats. */
export function driveFloor(spec: GameSpec, kind: string): number {
  // A rule of simulation version 3: a game stored before it has no floor, as it was verified.
  if (((spec.meta as GameSpec["meta"] | undefined)?.sim ?? 1) < SIM_DRIVE_FLOOR) return 0;
  return kind === "boat" ? 0 : VEHICLE.minOverSprint * sprintSpeed(spec);
}

/** Top speed of a spec vehicle in this game while the player drives it, tiles per second. */
export function vehicleTop(spec: GameSpec, def: Pick<Vehicle, "kind" | "speed">): number {
  return Math.max(tierTop(def), driveFloor(spec, def.kind));
}
