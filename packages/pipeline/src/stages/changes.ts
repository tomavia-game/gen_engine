import { SIDE_FEEL_MODELS, TOP_FEEL_MODELS, type GameSpec } from "@gen/spec";
import { abilityLines, castLines, fightLines, lockLines, placeLines, questStepLines, renameLines, type NameChange } from "./changes-lost";
import { beatNouns, CHALLENGE } from "./core";
import { missionLines } from "./changes-missions";
import { peaceBase, promiseNotes, unmet } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const FLAT_NAMES: Record<string, string> = Object.fromEntries(Object.entries({ ...SIDE_FEEL_MODELS, ...TOP_FEEL_MODELS }).map(([id, m]) => [id, m.name]));

export function handlingLine(authored: GameSpec, spec: GameSpec): string | null {
  const name = !spec.open && authored.feel && !spec.feel ? FLAT_NAMES[authored.feel.model] : undefined;
  return name ? `The game has the standard handling: the test player could not finish it with "${name}".` : null;
}

export function creatorChanges(authored: GameSpec, spec: GameSpec, extra: { renamed?: NameChange[] } = {}): string[] {
  const out: string[] = promiseNotes(authored, spec);
  out.push(...renameLines(extra.renamed ?? [], spec));
  const handling = handlingLine(authored, spec);
  if (handling) out.push(handling);
  authored = peaceBase(authored);
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  if (!spec.open) {
    const keys = authored.items.filter((i) => i.kind === "key" && !spec.items.some((x) => x.id === i.id)).map((i) => i.name);
    const told = unmet(spec).some((u) => u.item.check === "has_item_kind" && u.item.ref === "key") && out.some((l) => /^You asked for/.test(l) && /\bkeys?\b/i.test(l));
    if (keys.length && !told) out.push(`${keys.length === 1 ? "A key was" : "Keys were"} cut because no lock needs ${keys.length === 1 ? "it" : "them"} any more: ${list(keys)}.`);
  }
  const quests = authored.quests.filter((q) => !spec.quests.some((x) => x.id === q.id));
  const label = (q: GameSpec["quests"][number]) => `"${q.title}"`;
  if (quests.length) out.push(`${spec.open ? (quests.length === 1 ? "A mission was" : "Missions were") : quests.length === 1 ? "A quest was" : "Quests were"} cut to make the game playable: ${list(quests.map(label))}.`);
  out.push(...castLines(authored, spec));
  const m = missionLines(authored, spec);
  out.push(...m.steps);
  const locks = lockLines(authored, spec);
  out.push(...abilityLines(authored, spec));
  out.push(...locks.lines, ...placeLines(authored, spec, locks.regions), ...m.ways, ...m.soft, ...m.counts, ...fightLines(authored, spec), ...questStepLines(authored, spec));
  return [...new Set(out)].slice(0, MAX);
}
