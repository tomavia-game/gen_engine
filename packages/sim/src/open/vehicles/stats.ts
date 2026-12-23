import { VEHICLE, type GameSpec, type Vehicle } from "@gen/spec";
import { kindImpl, type VehicleKindImpl } from "./kinds";
import { driveFloor, kindRow, tierTop } from "./top";

export interface VehStats {
  ref: string;
  name: string;
  kind: string;
  impl: VehicleKindImpl;
  top: number;
  acc: number;
  turn: number;
  grip: number;
  pivot: number;
  coast: number;
  mass: number;
  hp: number;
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

export function derive(def: Vehicle, floor = 0): VehStats {
  const k = kindRow(def.kind);
  const paper = tierTop(def);
  const top = Math.max(paper, floor);
  const lift = paper > 0 ? top / paper : 1;
  return {
    ref: def.id, name: def.name, kind: def.kind, impl: kindImpl(def.kind),
    top, acc: top / k.accel, turn: tier(VEHICLE.turnRate, def.handling) * k.turn * lift, grip: tier(VEHICLE.grip, def.handling) * k.slide,
    pivot: k.pivot, coast: k.coast, mass: k.mass, hp: tier(VEHICLE.hp, def.toughness),
    len: k.w, wid: k.h, size: Math.round(((k.w + k.h) / 2) * 100) / 100,
    weapon: def.weapon, siren: def.siren,
  };
}
