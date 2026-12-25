import { SIM_DRIVE_FLOOR, VEHICLE, topSprintMul, topWalkSpeed, type GameSpec, type Vehicle } from "@gen/spec";

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

type KindRow = (typeof VEHICLE.kind)[keyof typeof VEHICLE.kind];

export const kindRow = (kind: string): KindRow => (VEHICLE.kind as Record<string, KindRow>)[kind] ?? VEHICLE.kind.car;

export function tierTop(def: Pick<Vehicle, "kind" | "speed">): number {
  return tier(VEHICLE.topSpeed, def.speed) * kindRow(def.kind).speed;
}

export function sprintSpeed(spec: GameSpec): number {
  return topWalkSpeed(spec) * topSprintMul(spec);
}

export function driveFloor(spec: GameSpec, kind: string): number {
  if (((spec.meta as GameSpec["meta"] | undefined)?.sim ?? 1) < SIM_DRIVE_FLOOR) return 0;
  return kind === "boat" ? 0 : VEHICLE.minOverSprint * sprintSpeed(spec);
}

export function vehicleTop(spec: GameSpec, def: Pick<Vehicle, "kind" | "speed">): number {
  return Math.max(tierTop(def), driveFloor(spec, def.kind));
}
