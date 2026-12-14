/**
 * Destruction: what a vehicle goes through from the first dent to the burnt wreck.
 * (Feedback round, stream C; drawn by every renderer, see docs/OPENWORLD.md "Damage and wrecks".)
 *
 * The stage is derived, never stored: `damageStage` reads an entity's hit points and
 * flags, so it also works on games and saves made before the stages existed.
 *
 * | stage | when | what the simulation does |
 * |---|---|---|
 * | `intact` | above `VEHICLE.stage.dented` of max hp | nothing |
 * | `dented` | at or under `dented` | nothing; the body shows the damage |
 * | `smoking` | at or under `VEHICLE.stage.smoking` | top speed and acceleration fall (`VEHICLE.smokingTop`) |
 * | `burning` | 0 hp, `Flag.Wrecking` | crew out, the blast circle telegraphed for the fuse, the player may still get out |
 * | `wreck` | after the blast, `Flag.Wrecked` | a burnt husk: solid, pushable, never entered, damaged or driven again; removed later out of sight |
 *
 * Every change of stage fires one `destruct` event (SimEvent). The older events keep
 * their meaning: `vehicle` with state "wreck" when burning starts, `explosion` at the blast.
 */
import { Flag, type EntityKind, type EntityView } from "./sim";
import { VEHICLE } from "./tuning";

export const DAMAGE_STAGES = ["intact", "dented", "smoking", "burning", "wreck"] as const;
export type DamageStage = (typeof DAMAGE_STAGES)[number];

/** What caused a change of stage. `repair` is the only cause that moves a stage back up. */
export type DestructCause = "crash" | "shot" | "blast" | "fire" | "world" | "repair";

/** The `destruct` event's payload (the SimEvent member adds `t: "destruct"`). */
export interface DestructEvent {
  id: number;
  kind: EntityKind;
  ref: string;
  /** The stage entered; "gone" when a wreck is taken out of the world (fade it, do not pop it). */
  stage: DamageStage | "gone";
  from: DamageStage;
  x: number;
  y: number;
  /** Heading in radians, so debris and the husk keep the vehicle's orientation. */
  dir: number;
  cause: DestructCause;
}

/** The damage stage of a vehicle (any entity with hit points works). */
export function damageStage(e: Pick<EntityView, "hp" | "maxHp" | "flags">): DamageStage {
  if (e.flags & Flag.Wrecked) return "wreck";
  if (e.flags & Flag.Wrecking) return "burning";
  const share = e.maxHp > 0 ? e.hp / e.maxHp : 1;
  if (share <= 0) return "burning";
  if (share <= VEHICLE.stage.smoking) return "smoking";
  if (share <= VEHICLE.stage.dented) return "dented";
  return "intact";
}

/** 0 (intact) to 4 (wreck): for comparisons and compact storage. */
export const stageIndex = (s: DamageStage): number => DAMAGE_STAGES.indexOf(s);
