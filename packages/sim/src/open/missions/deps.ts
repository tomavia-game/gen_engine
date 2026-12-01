/**
 * What missions need from the systems built in parallel (vehicles S2, crime S3), behind
 * one function each. The defaults read only contract data (state.open.vehicle,
 * state.open.wanted, entity fields); connect.ts replaces the vehicle entries with the
 * vehicle system's own functions, and tests substitute fakes the same way. Survival (S4)
 * needs no entry: missions count its `crafted` and `block_placed` signals and its
 * gathered counter.
 */
import { VEHICLE, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface PlayerVehicle {
  /** Entity id of the vehicle. */
  id: number;
  /** Vehicle id in the spec. */
  ref: string;
  kind: string;
}

export interface MissionDeps {
  /** S2: the vehicle the player is driving or riding, or null on foot. */
  vehicle(g: Game): PlayerVehicle | null;
  /** S2: has this vehicle entity been wrecked (destroyed)? */
  wrecked(g: Game, e: Entity): boolean;
  /**
   * S2: steer a mission vehicle (a chase target) toward a point along the roads, this
   * tick, at `share` of its top speed (default 1). Return false when it cannot (the
   * entity's own AI then moves it).
   */
  driveTo(g: Game, e: Entity, x: number, y: number, share?: number): boolean;
  /**
   * S2: keep a mission vehicle (a chase target not yet approached) where it is, this
   * tick. Return false when it cannot (the entity's own AI then moves it).
   */
  hold(g: Game, e: Entity): boolean;
  /** S3: wanted stars, 0 when the game has no wanted system. */
  wanted(g: Game): number;
  /** S3: does a member of this faction see the player (and mean them harm)? */
  seenBy(g: Game, faction: string): boolean;
}

const DEFAULTS: MissionDeps = {
  vehicle(g) {
    const v = g.d.state.open?.vehicle;
    return v ? { id: v.entity, ref: v.ref, kind: v.kind } : null;
  },
  wrecked(_g, e) {
    return !e.alive || e.gone || e.hp <= 0;
  },
  driveTo() {
    return false;
  },
  hold() {
    return false;
  },
  wanted(g) {
    return g.d.state.open?.wanted?.level ?? 0;
  },
  seenBy(g, faction) {
    const members = new Set(g.spec.enemies.filter((e) => e.faction === faction).map((e) => e.id));
    if (!members.size) return false;
    for (const e of g.d.state.entities as Entity[]) {
      if (e.kind !== "enemy" || !e.alive || e.gone || !members.has(e.ref)) continue;
      if (e.ai.see && (e.ai.pdist ?? Infinity) <= (e.ai.aggro ?? 0)) return true;
    }
    return false;
  },
};

let deps: MissionDeps = { ...DEFAULTS };

export function missionDeps(): MissionDeps {
  return deps;
}

/** Replace some dependencies (a system that landed, or a test fake). Returns a function that restores the previous ones. */
export function setMissionDeps(over: Partial<MissionDeps>): () => void {
  const prev = deps;
  deps = { ...deps, ...over };
  return () => {
    deps = prev;
  };
}

/** Top speed of a vehicle id in tiles per second, from its tiers. */
export function vehicleSpeed(spec: GameSpec, id: string): number {
  const v = spec.vehicles?.find((x) => x.id === id);
  if (!v) return 0;
  const k = (VEHICLE.kind as Record<string, { speed: number }>)[v.kind];
  return tierOf(VEHICLE.topSpeed, v.speed) * (k?.speed ?? 1);
}

/** A tier table entry (tiers 1..5). */
export const tierOf = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;
