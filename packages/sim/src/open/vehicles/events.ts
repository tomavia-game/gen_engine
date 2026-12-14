/**
 * Vehicle events for renderers and audio (SimEvent "vehicle" and "crash"), and the
 * listener seam other open-world systems use to react to what vehicles do without
 * reading the event queue: S3 turns thefts, run-over pedestrians and wrecked law cars
 * into crimes; S5 watches wrecks and thefts for its objectives.
 */
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface VehicleListener {
  /** The player took a vehicle that is not theirs; `driven` when someone was at the wheel (they were thrown out). */
  theft?(g: Game, v: Entity, driven: boolean): void;
  /** A vehicle hit a walker (pedestrian, enemy, NPC, the player) hard enough to hurt; `by` is the driver: "player", "ai" or "". */
  ran?(g: Game, v: Entity, target: Entity, speed: number, by: string): void;
  /** Vehicle `v` was damaged by `amount` from `source` (entity id; 0 for the world). */
  damaged?(g: Game, v: Entity, amount: number, source: number): void;
  /** Vehicle `v` started burning; `source` is who did the last damage (0 for a crash or the world). */
  wrecked?(g: Game, v: Entity, source: number): void;
  /** A pedestrian was killed; `source` is the entity id that did it. */
  pedKilled?(g: Game, ped: Entity, source: number): void;
  /** The player got in (`enter`) or out (`exit`) of a vehicle. */
  driver?(g: Game, v: Entity, state: "enter" | "exit"): void;
}

const LISTENERS: VehicleListener[] = [];

/** Add a listener (idempotent for the same object). */
export function addVehicleListener(l: VehicleListener): void {
  if (!LISTENERS.includes(l)) LISTENERS.push(l);
}

export function removeVehicleListener(l: VehicleListener): void {
  const i = LISTENERS.indexOf(l);
  if (i >= 0) LISTENERS.splice(i, 1);
}

export function notify<K extends keyof VehicleListener>(k: K, ...args: Parameters<NonNullable<VehicleListener[K]>>): void {
  for (const l of LISTENERS) (l[k] as ((...a: unknown[]) => void) | undefined)?.(...args);
}

type VehState = "enter" | "exit" | "wreck" | "horn" | "siren_on" | "siren_off" | "skid";

export function vehicleEvent(g: Game, v: Entity, state: VehState): void {
  g.emit({ t: "vehicle", id: v.id, ref: v.ref, state, x: round(v.x), y: round(v.y) });
}

export function horn(g: Game, v: Entity): void {
  vehicleEvent(g, v, "horn");
}

/** `other` 0 for a wall; (nx, ny) points from the vehicle toward what it hit, when the contact knows it (vehicle pairs). */
export function crashEvent(g: Game, v: Entity, speed: number, other = 0, dmg = 0, nx?: number, ny?: number): void {
  const e: Extract<import("@gen/spec").SimEvent, { t: "crash" }> = { t: "crash", id: v.id, x: round(v.x), y: round(v.y), speed: Math.round(speed * 10) / 10, other, dmg };
  if (nx !== undefined && ny !== undefined) (e.nx = nx), (e.ny = ny);
  g.emit(e);
}

const round = (n: number) => Math.round(n * 100) / 100;
