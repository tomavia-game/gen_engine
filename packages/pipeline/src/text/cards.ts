import { wholeSentences, type GameSpec, type Quest } from "@gen/spec";
import { nameCounter, namesPhrase, startsWithVerb } from "@gen/verify";

type Spec = GameSpec;

export function saysNoMore(spec: Spec, title: string): boolean {
  return !startsWithVerb(title, true) && !nameCounter(spec)(title).length;
}

const giverOf = (spec: Spec, q: Quest): string => spec.npcs.find((n) => n.id === q.mission?.giver)?.name ?? "";
const isMain = (q: Quest): boolean => q.main || q.mission?.kind === "story" || q.mission?.kind === "finale";

export function needsCard(spec: Spec, q: Quest): boolean {
  if (!isMain(q) || !giverOf(spec, q)) return false;
  return spec.meta.text?.density !== "bare" || saysNoMore(spec, q.title);
}

const WANTED = "wants this done.";
export const plainCard = (spec: Spec, q: Quest): string => `${giverOf(spec, q)} ${WANTED}`;
const isPlain = (spec: Spec, q: Quest): boolean => !!q.desc && q.desc === plainCard(spec, q);

export function openCards(spec: Spec): void {
  if (!wholeSentences(spec.meta.text)) return;
  for (const q of spec.quests) if (!q.desc.trim() && needsCard(spec, q)) q.desc = plainCard(spec, q);
}

export function closeCards(spec: Spec): number {
  if (!wholeSentences(spec.meta.text)) return 0;
  const plain = spec.quests.filter((q) => isPlain(spec, q));
  for (const q of plain) q.desc = "";
  return plain.length;
}

export function unwrittenCards(spec: Spec): Map<string, string[]> {
  return new Map(spec.quests.flatMap((q, i) => (isPlain(spec, q) ? [[`quests[${i}].desc`, ["Nobody has written this line yet. Say in one plain sentence why this job matters: who is hurt, robbed or in danger, or what the player gains by it."]] as const] : [])).map(([p, why]) => [p, [...why]]));
}

const LAW = /\b(?:police|cops?|the law|wanted level)\b/i;
const takesCar = (q: Quest) => q.stages.some((s) => s.objective.type === "steal");

export function lawName(spec: Spec): string {
  return spec.factions?.find((f) => f.id === spec.open?.wanted?.faction)?.name ?? "";
}

export function alarms(spec: Spec, q: Quest): boolean {
  const law = lawName(spec);
  return !!law && takesCar(q) && (LAW.test(q.desc) || namesPhrase(q.desc, law) || q.desc.toLowerCase().includes(law.toLowerCase()));
}

export function keepQuiet(base: Spec, spec: Spec): void {
  for (const q of spec.quests) {
    const old = base.quests.find((x) => x.id === q.id);
    if (old && alarms(spec, q) && !alarms(base, old)) q.desc = "";
  }
}
