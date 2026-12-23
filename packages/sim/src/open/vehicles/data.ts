import type { Game } from "../../game";
import { owData } from "../systems";

export const VEH_VERSION = 1;

export interface DynVehicle {
  id: string;
  ref: string;
  area: string;
  x: number;
  y: number;
  dir: number;
  hp: number;
  owned: boolean;
  live: boolean;
  pin: string;
  key: string;
  ai: Record<string, unknown> | null;
  flags: number;
}

export interface VehData {
  v: number;
  drive: number;
  lock: number;
  lockKind: "" | "enter" | "exit";
  lockTarget: number;
  dyn: DynVehicle[];
  next: number;
  streamT: number;
  ambT: number;
  startDone: boolean;
  respawns: number;
  lastSpawned: number[];
}

export function vdata(g: Game): VehData {
  return owData<VehData>(g, "vehicles", freshVehicles);
}

export function freshVehicles(): VehData {
  return {
    v: VEH_VERSION, drive: 0, lock: 0, lockKind: "", lockTarget: 0, dyn: [], next: 1, streamT: 0, ambT: 0, startDone: false, respawns: 0,
    lastSpawned: [],
  };
}

export function migrateVehicles(d: VehData): void {
  if (d.v > VEH_VERSION) throw new Error(`sim: vehicle save version ${d.v} is newer than this engine (${VEH_VERSION})`);
  const fresh = freshVehicles() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in fresh) if (cur[k] === undefined) cur[k] = fresh[k];
  d.v = VEH_VERSION;
}
