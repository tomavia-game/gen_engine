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

export function activeMission(state: SimState): QuestView | null {
  const ms = state.quests.filter((q) => q.state === "active" && q.kind);
  ms.sort((a, b) => KIND_ORDER[a.kind!] - KIND_ORDER[b.kind!]);
  return ms[0] ?? null;
}

export function moneyText(spec: GameSpec, amount: number, currency = spec.progression.currency): string {
  if (!(amount > 0)) return "";
  const name = spec.items.find((i) => i.id === currency)?.name ?? (currency ? humanize(currency) : "");
  const n = amount.toLocaleString("en-US");
  if (!name) return n;
  return amount === 1 && name.endsWith("s") ? `${n} ${name.slice(0, -1)}` : `${n} ${name}`;
}

export function rewardParts(spec: GameSpec, offer: MissionOfferView): string[] {
  const money = moneyText(spec, offer.reward, offer.currency || spec.progression.currency);
  return [money, ...offer.extras.filter((x) => x.trim())].filter(Boolean);
}

export function stageType(spec: GameSpec, q: QuestView): string {
  return spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective.type ?? "";
}

export function raceText(spec: GameSpec, q: QuestView): string {
  if (stageType(spec, q) !== "race" || q.goal <= 0) return "";
  return `Checkpoint ${Math.min(q.goal, q.progress + 1)} of ${q.goal}`;
}

export function timerText(q: QuestView): string {
  return q.timeLeft !== undefined && q.timeLeft >= 0 ? `${formatTime(q.timeLeft)} left` : "";
}

export const TIMER_LOW = 15;

export function stepText(spec: GameSpec, q: QuestView): string {
  const n = spec.quests.find((x) => x.id === q.id)?.stages.length ?? 0;
  return n > 1 ? `Step ${q.stage + 1} of ${n}` : "";
}

export function giverName(spec: GameSpec, questId: string): string {
  const m = spec.quests.find((q) => q.id === questId)?.mission;
  if (!m) return "";
  if (m.giver) return spec.npcs.find((n) => n.id === m.giver)?.name ?? humanize(m.giver);
  return "";
}

export function regionName(spec: GameSpec, regionId: string): string {
  return spec.regions.find((r) => r.id === regionId)?.name ?? "";
}

export function lawName(spec: GameSpec): string {
  const id = spec.open?.wanted.faction;
  return id ? spec.factions?.find((f) => f.id === id)?.name ?? "" : "";
}
