import type { Area, BuiltWorld, GameSpec } from "@gen/spec";
import type { RegionPlan, WorldPlan } from "../plan";
import type { Rng } from "../rng";

export interface AreaPassContext {
  spec: GameSpec;
  world: WorldPlan;
  plan: RegionPlan;
  rng: Rng;
}

export interface WorldMechanic {
  id: string;
  order: number;
  on(spec: GameSpec): boolean;
  area?(area: Area, ctx: AreaPassContext): Area | void;
  world?(built: BuiltWorld, spec: GameSpec, seed: number): void;
}

const MECHANICS: WorldMechanic[] = [];

export function registerWorldMechanic(m: WorldMechanic): void {
  const i = MECHANICS.findIndex((x) => x.id === m.id);
  if (i >= 0) MECHANICS.splice(i, 1);
  MECHANICS.push(m);
  MECHANICS.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
}

export const worldMechanicsOf = (spec: GameSpec): readonly WorldMechanic[] => MECHANICS.filter((m) => m.on(spec));
