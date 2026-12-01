/**
 * The vehicle system's saved data (g.d.ow.vehicles) and its per-Game caches.
 *
 * Live vehicles, traffic and pedestrians are entities: their state is in the entity
 * (e.ai, saved with the entity list). What is saved here is what outlives an entity:
 * who the player is driving, the animation lock, and the dynamic vehicles (moved world
 * spawns, owned, given and mission vehicles) that must come back when the player
 * returns to where they were left.
 */
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when VehData changes shape, and add a step to `migrateVehicles`. */
export const VEH_VERSION = 1;

/** A vehicle that is not a world spawn and must persist out of sight (stored here when not live). */
export interface DynVehicle {
  /** "dv<n>"; also e.ai.dv on the live entity. */
  id: string;
  ref: string;
  area: string;
  x: number;
  y: number;
  dir: number;
  hp: number;
  owned: boolean;
  /** Live right now in the current area (the entity carries e.ai.dv = id). */
  live: boolean;
  /** Kept live at any distance (mission vehicles). */
  pin: string;
  /** give_vehicle key: a second give of the same key replaces this one. */
  key: string;
  /** The entity's ai bag when it was stored (driver, crew, orders), restored when it comes back. */
  ai: Record<string, unknown> | null;
  flags: number;
}

export interface VehData {
  v: number;
  /** Entity id of the vehicle the player is in, 0 on foot. */
  drive: number;
  /** Seconds left of the getting-in or getting-out animation, and which. */
  lock: number;
  lockKind: "" | "enter" | "exit";
  /** Getting in: the vehicle being entered. */
  lockTarget: number;
  dyn: DynVehicle[];
  next: number;
  /** Ticks until the next dynamic-vehicle streaming pass. */
  streamT: number;
  /** Ticks until the next ambient pass. */
  ambT: number;
  /** The start vehicle has been placed (when the world had no spawn for it). */
  startDone: boolean;
  /** Core respawn count last seen (a death while driving). */
  respawns: number;
  /** Entity ids spawned by the last give_vehicle or spawn_vehicle action (for missions to tag). */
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
