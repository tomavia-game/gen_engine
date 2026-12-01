/**
 * Numbers of a spec vehicle: its tiers through VEHICLE (tuning.ts) and its kind's
 * row. Derived and cached per spec; never saved.
 */
import { VEHICLE, type GameSpec, type Vehicle } from "@gen/spec";
import { kindImpl, type VehicleKindImpl } from "./kinds";

export interface VehStats {
  ref: string;
  name: string;
  kind: string;
  impl: VehicleKindImpl;
  /** Top forward speed, tiles per second. */
  top: number;
  /** Acceleration, tiles per second squared. */
  acc: number;
  /** Turn rate at speed, radians per second (handling tier times the kind's turn). */
  turn: number;
  /** Sideways velocity removed per second (handling tier times the kind's slide). */
  grip: number;
  pivot: number;
  coast: number;
  mass: number;
  hp: number;
  /** Drawn length and width; the collider is a square of side `size`. */
  len: number;
  wid: number;
  size: number;
  weapon: string;
  siren: boolean;
}

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

type KindRow = (typeof VEHICLE.kind)[keyof typeof VEHICLE.kind];

const cache = new WeakMap<GameSpec, Map<string, VehStats | null>>();

export function vehicleDef(spec: GameSpec, ref: string): Vehicle | undefined {
  return spec.vehicles?.find((v) => v.id === ref);
}

/** Numbers for vehicle `ref`, or null when the spec has no such vehicle. */
export function vehicleStats(spec: GameSpec, ref: string): VehStats | null {
  let m = cache.get(spec);
  if (!m) cache.set(spec, (m = new Map()));
  if (m.has(ref)) return m.get(ref)!;
  const def = vehicleDef(spec, ref);
  const st = def ? derive(def) : null;
  m.set(ref, st);
  return st;
}

export function derive(def: Vehicle): VehStats {
  const k: KindRow = (VEHICLE.kind as Record<string, KindRow>)[def.kind] ?? VEHICLE.kind.car;
  const top = tier(VEHICLE.topSpeed, def.speed) * k.speed;
  return {
    ref: def.id, name: def.name, kind: def.kind, impl: kindImpl(def.kind),
    top, acc: top / k.accel, turn: tier(VEHICLE.turnRate, def.handling) * k.turn, grip: tier(VEHICLE.grip, def.handling) * k.slide,
    pivot: k.pivot, coast: k.coast, mass: k.mass, hp: tier(VEHICLE.hp, def.toughness),
    // A square collider between the drawn width and length: noses may clip a wall a little, but every
    // vehicle fits a lane of a 4-tile street (docs/OPENWORLD.md, Vehicles).
    len: k.w, wid: k.h, size: Math.round(((k.w + k.h) / 2) * 100) / 100,
    weapon: def.weapon, siren: def.siren,
  };
}
