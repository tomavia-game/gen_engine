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
  vehicle_entered: {},
  vehicle_wrecked: {},
};

export function inVehicle(g: Game, ref: string): boolean {
  if (!g.spec.open) return false;
  const v = playerVehicle(g);
  if (!v) return false;
  return !ref || v.ref === ref || vehicleStats(g.spec, v.ref)?.kind === ref;
}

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
  vehicle: { open: (g: Game, gate: GateSpec) => inVehicle(g, gate.ref) || ownsVehicle(g, gate.ref) },
};

export const VEHICLE_ITEMS: Record<string, ItemKindImpl> = {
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
