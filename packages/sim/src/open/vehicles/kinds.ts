/**
 * VEHICLE_KINDS implementations: what each kind may drive over, which road edges it
 * follows, and the switches of its handling model. The numbers (speed, size, mass,
 * slide, turn, pivot, coast) are in VEHICLE.kind in tuning.ts.
 */
import { Tile, type Area } from "@gen/spec";
import { skyAt } from "../../world/sky";

export interface VehicleKindImpl {
  /** True when the vehicle may not occupy a tile of this kind. */
  blocks(t: number): boolean;
  /** Road edge kinds its AI drivers follow (traffic, routes, pursuit). */
  roads: readonly ("street" | "avenue" | "path" | "water")[];
  /** Hurts walkers it hits at speed (mounts never do: they shove). */
  rams: boolean;
  /** Can back up (animals turn around instead). */
  reverses: boolean;
  /** Dash is a handbrake (true) or a gallop (mounts). */
  handbrake: boolean;
  /** Its rider is thrown off in a hard crash. */
  throws: boolean;
  /** Ambient traffic may use it. */
  traffic: boolean;
  /**
   * Water only, so open sky (an airy islands channel, Water for collision, world/sky.ts) holds it up
   * no better than a wall: boats. Checked by the collider with the tile's position (blocks() sees
   * only the tile kind).
   */
  floats?: boolean;
}

const solidish = (t: number) => t === Tile.Solid || t === Tile.Breakable;
const LAND = ["street", "avenue"] as const;

/** Wheels: roads and open ground; blocked by walls, water, low fences, pits and hazards. */
const wheels = (t: number) => solidish(t) || t === Tile.Water || t === Tile.Low || t === Tile.Pit || t === Tile.Hazard;

export const VEHICLE_KINDS_IMPL: Record<string, VehicleKindImpl> = {
  car: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  fast_car: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  heavy: { blocks: wheels, roads: LAND, rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  bike: { blocks: wheels, roads: ["street", "avenue", "path"], rams: true, reverses: true, handbrake: true, throws: true, traffic: true },
  /** Hops Low tiles (fences, hedges); never hurts anyone. */
  mount: {
    blocks: (t) => solidish(t) || t === Tile.Water || t === Tile.Pit || t === Tile.Hazard,
    roads: ["street", "avenue", "path"], rams: false, reverses: false, handbrake: false, throws: false, traffic: false,
  },
  cart: { blocks: wheels, roads: ["street", "avenue", "path"], rams: true, reverses: true, handbrake: true, throws: false, traffic: true },
  /** Water only. */
  boat: { blocks: (t) => t !== Tile.Water, roads: ["water"], rams: true, reverses: true, handbrake: true, throws: false, traffic: true, floats: true },
  /** Land and water alike; walls, fences and hazards still stop it. */
  hover: {
    blocks: (t) => solidish(t) || t === Tile.Low || t === Tile.Hazard,
    roads: ["street", "avenue", "path", "water"], rams: true, reverses: true, handbrake: true, throws: false, traffic: false,
  },
};

/** May a vehicle of this kind occupy tile (tx, ty) of area `a`, whose tile kind is `t`? */
export function kindBlocksAt(impl: VehicleKindImpl, t: number, a: Area, tx: number, ty: number): boolean {
  return impl.blocks(t) || (!!impl.floats && skyAt(a, tx, ty));
}

export function kindImpl(kind: string): VehicleKindImpl {
  return VEHICLE_KINDS_IMPL[kind] ?? VEHICLE_KINDS_IMPL.car!;
}
