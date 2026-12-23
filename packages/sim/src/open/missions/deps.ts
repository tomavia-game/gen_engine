import { VEHICLE, type GameSpec } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface PlayerVehicle {
  id: number;
  ref: string;
  kind: string;
}

export interface MissionDeps {
  vehicle(g: Game): PlayerVehicle | null;
  wrecked(g: Game, e: Entity): boolean;
  driveTo(g: Game, e: Entity, x: number, y: number, share?: number): boolean;
  hold(g: Game, e: Entity): boolean;
  wanted(g: Game): number;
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

export function setMissionDeps(over: Partial<MissionDeps>): () => void {
  const prev = deps;
  deps = { ...deps, ...over };
  return () => {
    deps = prev;
  };
}

export function vehicleSpeed(spec: GameSpec, id: string): number {
  const v = spec.vehicles?.find((x) => x.id === id);
  if (!v) return 0;
  const k = (VEHICLE.kind as Record<string, { speed: number }>)[v.kind];
  return tierOf(VEHICLE.topSpeed, v.speed) * (k?.speed ?? 1);
}

export const tierOf = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;
