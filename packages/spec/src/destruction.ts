import { Flag, type EntityKind, type EntityView } from "./sim";
import { VEHICLE } from "./tuning";

export const DAMAGE_STAGES = ["intact", "dented", "smoking", "burning", "wreck"] as const;
export type DamageStage = (typeof DAMAGE_STAGES)[number];

export type DestructCause = "crash" | "shot" | "blast" | "fire" | "world" | "repair";

export interface DestructEvent {
  id: number;
  kind: EntityKind;
  ref: string;
  stage: DamageStage | "gone";
  from: DamageStage;
  x: number;
  y: number;
  dir: number;
  cause: DestructCause;
}

export function damageStage(e: Pick<EntityView, "hp" | "maxHp" | "flags">): DamageStage {
  if (e.flags & Flag.Wrecked) return "wreck";
  if (e.flags & Flag.Wrecking) return "burning";
  const share = e.maxHp > 0 ? e.hp / e.maxHp : 1;
  if (share <= 0) return "burning";
  if (share <= VEHICLE.stage.smoking) return "smoking";
  if (share <= VEHICLE.stage.dented) return "dented";
  return "intact";
}

export const stageIndex = (s: DamageStage): number => DAMAGE_STAGES.indexOf(s);
