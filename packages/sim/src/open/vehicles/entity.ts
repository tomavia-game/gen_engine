import { Flag, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import { setFlag, Team } from "../../entity";
import type { Game } from "../../game";
import { vdata } from "./data";
import { vehicleStats, type VehStats } from "./stats";

export interface VehicleOptions {
  dir?: number;
  owned?: boolean;
  crew?: string[];
  driven?: boolean;
  hp?: number;
}

export const isVehicle = (e: Entity | undefined | null): e is Entity => !!e && e.kind === "vehicle";

export function statsOf(g: Game, v: Entity): VehStats {
  return vehicleStats(g.spec, v.ref, v.id === vdata(g).drive)!;
}

export function makeVehicle(g: Game, ref: string, x: number, y: number, o: VehicleOptions = {}): Entity | null {
  const st = vehicleStats(g.spec, ref);
  if (!st) {
    g.warnOnce(`vehicle:${ref}`, `unknown vehicle "${ref}" skipped`);
    return null;
  }
  const e = g.newEntity("vehicle", ref, x, y, st.size, st.size);
  e.team = Team.Neutral;
  e.hp = e.maxHp = st.hp;
  if (o.hp !== undefined) e.hp = Math.max(1, Math.min(st.hp, o.hp));
  e.dir = o.dir ?? 0;
  e.facing = Math.cos(e.dir) < 0 ? -1 : 1;
  e.heavy = st.mass >= 2;
  e.collide = true;
  const crew = o.crew ?? [];
  const driven = o.driven ?? crew.length > 0;
  e.ai = { vk: st.kind, drv: driven ? "ai" : "", crew: [...crew], c: { m: "park" }, amb: "", dv: "", spd: 0, wreckT: -1, hits: [], hornT: 0, skidT: 0 };
  setFlag(e, Flag.Owned, !!o.owned);
  setFlag(e, Flag.Driving, driven);
  if (crew.some((c) => c.startsWith("enemy:"))) {
    e.team = Team.Hostile;
    e.flags |= Flag.Hostile;
  }
  if (st.siren) e.light = 0;
  return e;
}

export function forwardSpeed(v: Entity): number {
  return v.vx * Math.cos(v.dir) + v.vy * Math.sin(v.dir);
}

export function speedOf(v: Entity): number {
  return Math.sqrt(v.vx * v.vx + v.vy * v.vy);
}

export const wrecking = (v: Entity) => (v.ai.wreckT ?? -1) >= 0;

export const wrecked = (v: Entity) => (v.flags & Flag.Wrecked) !== 0;

export function damageTop(v: Entity): number {
  if (wrecking(v)) return VEHICLE.burningTop;
  if (v.ai.vk === "mount") return 1;
  return v.maxHp > 0 && v.hp / v.maxHp <= VEHICLE.stage.smoking ? VEHICLE.smokingTop : 1;
}

export const WRECK = { delay: VEHICLE.wreckDelay, radius: VEHICLE.explodeRadius } as const;
