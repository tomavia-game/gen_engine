/**
 * Steal targets the law watches. A mission whose text tells the player about the law
 * ("...and you learn how to work the Harbor Watch") promises that taking its vehicle is
 * a crime the law answers. Pedestrian witnesses and patrols are chance: on most seeds
 * nobody stands by a pier at the moment of the theft, so the promise would be broken.
 * Such a target is marked `ai.owAlarm`; the crime system (crime/vehicles.ts) treats its
 * theft as known at once, at least one star. Without a wanted system nothing changes.
 */
import type { Objective } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { questDef } from "./data";

/** Plain words that name the law in any theme, besides the law faction's own name. */
const LAW_WORDS = /\b(?:police|cops?|the law|wanted level)\b/i;

/** Does this mission (its description or this stage's line) talk about the law? */
export function talksOfLaw(g: Game, quest: string, stage: number): boolean {
  const law = g.spec.open?.wanted?.faction;
  if (!law) return false;
  const qd = questDef(g, quest);
  if (!qd) return false;
  const text = `${qd.desc ?? ""} ${qd.stages[stage]?.text ?? ""}`;
  const name = g.spec.factions?.find((f) => f.id === law)?.name ?? "";
  if (name && text.toLowerCase().includes(name.toLowerCase())) return true;
  return LAW_WORDS.test(text);
}

/** Mark a vehicle a stage spawned as its steal target the law watches, when the mission says so. */
export function markWatched(g: Game, e: Entity, o: Objective, quest: string, stage: number): void {
  if (o.type !== "steal" || e.kind !== "vehicle" || e.ref !== o.ref) return;
  if (talksOfLaw(g, quest, stage)) e.ai.owAlarm = 1;
}
