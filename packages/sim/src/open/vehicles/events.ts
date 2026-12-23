import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface VehicleListener {
  theft?(g: Game, v: Entity, driven: boolean): void;
  ran?(g: Game, v: Entity, target: Entity, speed: number, by: string): void;
  damaged?(g: Game, v: Entity, amount: number, source: number): void;
  wrecked?(g: Game, v: Entity, source: number): void;
  pedKilled?(g: Game, ped: Entity, source: number): void;
  driver?(g: Game, v: Entity, state: "enter" | "exit"): void;
}

const LISTENERS: VehicleListener[] = [];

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

export function crashEvent(g: Game, v: Entity, speed: number, other = 0, dmg = 0, nx?: number, ny?: number): void {
  const e: Extract<import("@gen/spec").SimEvent, { t: "crash" }> = { t: "crash", id: v.id, x: round(v.x), y: round(v.y), speed: Math.round(speed * 10) / 10, other, dmg };
  if (nx !== undefined && ny !== undefined) (e.nx = nx), (e.ny = ny);
  g.emit(e);
}

const round = (n: number) => Math.round(n * 100) / 100;
