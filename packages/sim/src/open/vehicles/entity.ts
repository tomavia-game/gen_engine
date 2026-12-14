/**
 * The vehicle entity (kind "vehicle", ref = spec vehicle id).
 *
 * Plain data like every entity: `dir` is the heading in radians (x right, y down),
 * `vx, vy` the world velocity, `w = h` the square collider (VehStats.size); the drawn
 * size is VEHICLE.kind[kind].w x h. Everything else lives in `e.ai` (saved):
 *
 * | field | meaning |
 * |---|---|
 * | `vk` | VEHICLE_KINDS id |
 * | `drv` | who drives: "" nobody, "player", "ai" |
 * | `crew` | occupants as "ped:<id>" or "enemy:<id>"; they get out when the vehicle is taken or unloaded |
 * | `c` | AI driver orders (ai.ts `Orders`) |
 * | `amb` | "traffic" for ambient traffic (despawned out of sight) |
 * | `dv` | dynamic vehicle id (data.ts `DynVehicle`) when it persists out of sight |
 * | `spd` | signed forward speed this tick (tiles/s) |
 * | `wreckT` | seconds left burning, 0 once it is a burnt wreck (Flag.Wrecked), or -1 |
 * | `huskT` | seconds it has been a burnt wreck |
 * | `stg` | damage stage last announced by a `destruct` event (index into DAMAGE_STAGES) |
 * | `cause` | what did the last damage (the `destruct` event's cause) |
 */
import { Flag, VEHICLE } from "@gen/spec";
import type { Entity } from "../../entity";
import { setFlag, Team } from "../../entity";
import type { Game } from "../../game";
import { vdata } from "./data";
import { vehicleStats, type VehStats } from "./stats";

export interface VehicleOptions {
  /** Heading in radians. */
  dir?: number;
  owned?: boolean;
  /** Occupants: "ped:<id>" or "enemy:<id>" entries; a crew with an enemy makes the vehicle hostile. */
  crew?: string[];
  /** Someone is at the wheel (an AI driver); default true when there is a crew. */
  driven?: boolean;
  hp?: number;
}

export const isVehicle = (e: Entity | undefined | null): e is Entity => !!e && e.kind === "vehicle";

/** The stats of a live vehicle (by its ref); the player's vehicle has the drive floor (stats.ts, #131). */
export function statsOf(g: Game, v: Entity): VehStats {
  return vehicleStats(g.spec, v.ref, v.id === vdata(g).drive)!;
}

/** Create a vehicle entity now in the current area; null when the spec has no such vehicle. */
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

/** Signed forward speed (tiles per second) along the heading. */
export function forwardSpeed(v: Entity): number {
  return v.vx * Math.cos(v.dir) + v.vy * Math.sin(v.dir);
}

/** Speed in any direction (tiles per second). */
export function speedOf(v: Entity): number {
  return Math.sqrt(v.vx * v.vx + v.vy * v.vy);
}

/** Burning, or already a burnt wreck: out of the game (not entered, driven or damaged). */
export const wrecking = (v: Entity) => (v.ai.wreckT ?? -1) >= 0;

/** The burnt wreck left by the blast (Flag.Wrecked). */
export const wrecked = (v: Entity) => (v.flags & Flag.Wrecked) !== 0;

/** Share of its top speed a vehicle can still reach: a smoking engine is slower, a burning one slower still. */
export function damageTop(v: Entity): number {
  if (wrecking(v)) return VEHICLE.burningTop;
  if (v.ai.vk === "mount") return 1;
  return v.maxHp > 0 && v.hp / v.maxHp <= VEHICLE.stage.smoking ? VEHICLE.smokingTop : 1;
}

/** Explosion and fire numbers in one place for the renderer and tests. */
export const WRECK = { delay: VEHICLE.wreckDelay, radius: VEHICLE.explodeRadius } as const;
