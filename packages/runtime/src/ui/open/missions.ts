/**
 * Mission wording for the HUD. The sim writes the instructions, fail conditions and
 * offer text; these helpers only pick which mission to show and put numbers into
 * plain phrases ("150 Chits", "Checkpoint 3 of 6", "1:05 left").
 */
import type { GameSpec, MissionOfferView, QuestView, SimState } from "@gen/spec";
import { formatTime } from "../labels";
import { humanize } from "../notices";

export type MissionKind = NonNullable<QuestView["kind"]>;

export const KIND_LABEL: Record<MissionKind, string> = {
  story: "Story mission",
  finale: "Final mission",
  side: "Side job",
  activity: "Activity",
};

const KIND_ORDER: Record<MissionKind, number> = { finale: 0, story: 1, side: 2, activity: 3 };

/** The one active mission (finale and story first), or null. Quests that are not missions are ignored. */
export function activeMission(state: SimState): QuestView | null {
  const ms = state.quests.filter((q) => q.state === "active" && q.kind);
  ms.sort((a, b) => KIND_ORDER[a.kind!] - KIND_ORDER[b.kind!]);
  return ms[0] ?? null;
}

/** "150 Chits", "1 Chit", or "" when the mission pays no money. */
export function moneyText(spec: GameSpec, amount: number, currency = spec.progression.currency): string {
  if (!(amount > 0)) return "";
  const name = spec.items.find((i) => i.id === currency)?.name ?? (currency ? humanize(currency) : "");
  const n = amount.toLocaleString("en-US");
  if (!name) return n;
  return amount === 1 && name.endsWith("s") ? `${n} ${name.slice(0, -1)}` : `${n} ${name}`;
}

/** Everything a mission gives, in plain words, for the offer card. */
export function rewardParts(spec: GameSpec, offer: MissionOfferView): string[] {
  const money = moneyText(spec, offer.reward, offer.currency || spec.progression.currency);
  return [money, ...offer.extras.filter((x) => x.trim())].filter(Boolean);
}

/** The objective type of a quest's current stage, from the spec. */
export function stageType(spec: GameSpec, q: QuestView): string {
  return spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective.type ?? "";
}

/** Race progress as words, or "" for other objectives: "Checkpoint 3 of 6". */
export function raceText(spec: GameSpec, q: QuestView): string {
  if (stageType(spec, q) !== "race" || q.goal <= 0) return "";
  return `Checkpoint ${Math.min(q.goal, q.progress + 1)} of ${q.goal}`;
}

/** Timer words for the panel, or "" when the stage has no timer. */
export function timerText(q: QuestView): string {
  return q.timeLeft !== undefined && q.timeLeft >= 0 ? `${formatTime(q.timeLeft)} left` : "";
}

/** Seconds under which the timer turns red and pulses. */
export const TIMER_LOW = 15;

/** How many stages the mission has and which one this is: "Step 2 of 3", or "" for one-step missions. */
export function stepText(spec: GameSpec, q: QuestView): string {
  const n = spec.quests.find((x) => x.id === q.id)?.stages.length ?? 0;
  return n > 1 ? `Step ${q.stage + 1} of ${n}` : "";
}

/** Who gives a mission, by name, from the spec (for the map's mission list). */
export function giverName(spec: GameSpec, questId: string): string {
  const m = spec.quests.find((q) => q.id === questId)?.mission;
  if (!m) return "";
  if (m.giver) return spec.npcs.find((n) => n.id === m.giver)?.name ?? humanize(m.giver);
  return "";
}

/** The district a landmark or NPC's place is in, by name. */
export function regionName(spec: GameSpec, regionId: string): string {
  return spec.regions.find((r) => r.id === regionId)?.name ?? "";
}

/** The law faction's name ("Harbor Watch"), or "" when the game has no wanted system. */
export function lawName(spec: GameSpec): string {
  const id = spec.open?.wanted.faction;
  return id ? spec.factions?.find((f) => f.id === id)?.name ?? "" : "";
}
