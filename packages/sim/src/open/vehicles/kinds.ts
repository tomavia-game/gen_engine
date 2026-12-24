import { Tile, type Area } from "@gen/spec";
import { skyAt } from "../../world/sky";

export interface VehicleKindImpl {
  blocks(t: number): boolean;
  roads: readonly ("street" | "avenue" | "path" | "water")[];
  rams: boolean;
  reverses: boolean;
  handbrake: boolean;
  throws: boolean;
  traffic: boolean;
  floats?: boolean;
}

const solidish = (t: number) => t === Tile.Solid || t === Tile.Breakable;
const LAND = ["street", "avenue"] as const;

const wheels = (t: number) => solidish(t) || t === Tile.Water || t === Tile.Low || t === Tile.Pit || t === Tile.Hazard;

export const VEHICLE_KINDS_IMPL: Record<string, VehicleKindImpl> = {
  car: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  fast_car: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  heavy: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  bike: { blocks: wheels, roads: ["street", "avenue", "path"], rams: true, reverses: true, handbrake: true, throws: true, traffic: true },
  mount: {
    blocks: (t) => solidish(t) || t === Tile.Water || t === Tile.Pit || t === Tile.Hazard,
    roads: ["street", "avenue", "path"], rams: false, reverses: false, handbrake: false, throws: false, traffic: false,
  },
  cart: { blocks: wheels, roads: ["street", "avenue", "path"], rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  boat: { blocks: (t) => t !== Tile.Water, roads: ["water"], rams: true, reverses: true, handbrake: true, throws: false, traffic: true, floats: true },
  hover: {
    blocks: (t) => solidish(t) || t === Tile.Low || t === Tile.Hazard,
    roads: ["street", "avenue", "path", "water"], rams: true, reverses: true, handbrake: true, throws: false, traffic: false,
  },
};

export function kindBlocksAt(impl: VehicleKindImpl, t: number, a: Area, tx: number, ty: number): boolean {
  return impl.blocks(t) || (!!impl.floats && skyAt(a, tx, ty));
}

export function kindImpl(kind: string): VehicleKindImpl {
  return VEHICLE_KINDS_IMPL[kind] ?? VEHICLE_KINDS_IMPL.car!;
}
