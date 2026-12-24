import type { Objective } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { questDef } from "./data";

const LAW_WORDS = /\b(?:police|cops?|the law|wanted level)\b/i;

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

export function markWatched(g: Game, e: Entity, o: Objective, quest: string, stage: number): void {
  if (o.type !== "steal" || e.kind !== "vehicle" || e.ref !== o.ref) return;
  if (talksOfLaw(g, quest, stage)) e.ai.owAlarm = 1;
}
