/**
 * The vehicle system's ids in the core tables: triggers vehicle_entered and
 * vehicle_wrecked, condition in_vehicle, actions give_vehicle and spawn_vehicle, gate
 * kind vehicle, item kind vehicle, ability hotwire.
 */
import type { Action, Cond, Item } from "@gen/spec";
import type { Game } from "../../game";
import type { TriggerImpl } from "../../logic";
import type { GateImpl, GateSpec } from "../../logic/gates";
import type { ItemKindImpl } from "../../logic/items";
import { giveVehicle, spawnAt } from "./api";
import { vdata } from "./data";
import { playerVehicle } from "./player";
import { vehicleStats } from "./stats";

export const VEHICLE_TRIGGERS: Record<string, TriggerImpl> = {
  /** ref = vehicle id; empty matches any (the default ref match). */
  vehicle_entered: {},
  vehicle_wrecked: {},
};

/** Does the player drive vehicle id or kind `ref` (any when empty)? */
export function inVehicle(g: Game, ref: string): boolean {
  if (!g.spec.open) return false;
  const v = playerVehicle(g);
  if (!v) return false;
  return !ref || v.ref === ref || vehicleStats(g.spec, v.ref)?.kind === ref;
}

/** Does the player own a vehicle of id or kind `ref` (anywhere in the world)? */
export function ownsVehicle(g: Game, ref: string): boolean {
  if (!g.spec.open) return false;
  for (const r of vdata(g).dyn) if (r.owned && (r.ref === ref || vehicleStats(g.spec, r.ref)?.kind === ref)) return true;
  return false;
}

export const VEHICLE_CONDS: Record<string, (g: Game, c: Cond) => boolean> = {
  in_vehicle: (g, c) => {
    const v = inVehicle(g, c.ref);
    return c.op === "not" ? !v : v;
  },
};

export const VEHICLE_ACTIONS: Record<string, (g: Game, a: Action) => void> = {
  /** In a stage's begin actions this is replaced, not duplicated, on retry: the key is the vehicle and place. */
  give_vehicle: (g, a) => {
    if (!g.spec.open) return;
    vdata(g).lastSpawned = [];
    giveVehicle(g, a.ref, a.at || undefined, `give:${a.ref}:${a.at}`);
  },
  spawn_vehicle: (g, a) => {
    if (!g.spec.open) return;
    vdata(g).lastSpawned = [];
    spawnAt(g, a.ref, a.at, Math.max(1, Math.round(a.n) || 1), a.text);
  },
};

export const VEHICLE_GATES: Record<string, GateImpl> = {
  /** Open while driving, or owning, a vehicle of kind (or id) ref. */
  vehicle: { open: (g: Game, gate: GateSpec) => inVehicle(g, gate.ref) || ownsVehicle(g, gate.ref) },
};

export const VEHICLE_ITEMS: Record<string, ItemKindImpl> = {
  /** Ownership papers: the vehicle is parked, owned, at the road nearest the player. */
  vehicle: {
    gain: (g: Game, item: Item) => {
      if (g.spec.open && item.ref) giveVehicle(g, item.ref, undefined, `item:${item.id}`);
      return true;
    },
  },
};

export const VEHICLE_ABILITIES: Record<string, { where: string }> = {
  hotwire: { where: "open/vehicles/player.ts canTake (vehicles the player does not own)" },
};
