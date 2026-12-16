/**
 * Numbers of a spec vehicle: its tiers through VEHICLE (tuning.ts) and its kind's
 * row; while the player drives, the top speed is raised to the game's drive floor
 * (top.ts). Derived and cached per spec; never saved.
 */
import { VEHICLE, type GameSpec, type Vehicle } from "@gen/spec";
import { kindImpl, type VehicleKindImpl } from "./kinds";
import { driveFloor, kindRow, tierTop } from "./top";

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

const cache = new WeakMap<GameSpec, Map<string, VehStats | null>>();
const driven = new WeakMap<GameSpec, Map<string, VehStats | null>>();

export function vehicleDef(spec: GameSpec, ref: string): Vehicle | undefined {
  return spec.vehicles?.find((v) => v.id === ref);
}

/**
 * Numbers for vehicle `ref`, or null when the spec has no such vehicle. `player`: the numbers while the
 * player drives it, with the top speed raised to the game's drive floor (#131, VEHICLE.minOverSprint).
 * AI drivers, traffic, parked vehicles and the mission timers and chase shares (missions/deps.ts
 * vehicleSpeed) keep the tier numbers, so the floor never makes a chase target or a police van faster.
 */
export function vehicleStats(spec: GameSpec, ref: string, player = false): VehStats | null {
  const store = player ? driven : cache;
  let m = store.get(spec);
  if (!m) store.set(spec, (m = new Map()));
  if (m.has(ref)) return m.get(ref)!;
  const def = vehicleDef(spec, ref);
  const st = def ? derive(def, player ? driveFloor(spec, def.kind) : 0) : null;
  m.set(ref, st);
  return st;
}

/**
 * `floor`: the least top speed (top.ts). Raised to it, acceleration and turn rate scale with the top speed, so
 * the vehicle drives the same lines at each share of its top speed, only quicker: it keeps its seconds to top
 * speed and its turning circles (a raised heavy still U-turns on a street, and the driving bot's manoeuvres
 * still fit), while mass, grip, slide and coast stay the kind's.
 */
export function derive(def: Vehicle, floor = 0): VehStats {
  const k = kindRow(def.kind);
  const paper = tierTop(def);
  const top = Math.max(paper, floor);
  const lift = paper > 0 ? top / paper : 1;
  return {
    ref: def.id, name: def.name, kind: def.kind, impl: kindImpl(def.kind),
    top, acc: top / k.accel, turn: tier(VEHICLE.turnRate, def.handling) * k.turn * lift, grip: tier(VEHICLE.grip, def.handling) * k.slide,
    pivot: k.pivot, coast: k.coast, mass: k.mass, hp: tier(VEHICLE.hp, def.toughness),
    // A square collider between the drawn width and length: noses may clip a wall a little, but every
    // vehicle fits a lane of a 4-tile street (docs/OPENWORLD.md, Vehicles).
    len: k.w, wid: k.h, size: Math.round(((k.w + k.h) / 2) * 100) / 100,
    weapon: def.weapon, siren: def.siren,
  };
}
