import { SIDE_FEEL_MODELS, TOP_FEEL_MODELS, type GameSpec } from "@gen/spec";
import { abilityLines, castLines, fightLines, lockLines, placeLines, questStepLines, renameLines, type NameChange } from "./changes-lost";
import { beatNouns, CHALLENGE } from "./core";
import { missionLines } from "./changes-missions";
import { ideaLines } from "./idea-ladder";
import { peaceBase, promiseNotes, unmet } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const FLAT_NAMES: Record<string, string> = Object.fromEntries(Object.entries({ ...SIDE_FEEL_MODELS, ...TOP_FEEL_MODELS }).map(([id, m]) => [id, m.name]));

export function handlingLine(authored: GameSpec, spec: GameSpec): string | null {
  const name = !spec.open && authored.feel && !spec.feel ? FLAT_NAMES[authored.feel.model] : undefined;
  return name ? `The game has the standard handling: the test player could not finish it with "${name}".` : null;
}

type Stage = GameSpec["quests"][number]["stages"][number];

export function endingCut(authored: GameSpec, spec: GameSpec): { was: string; is: string } | null {
  const ending = (s: GameSpec) => (s.win.kind === "quest" ? s.quests.find((q) => q.id === s.win.ref) : undefined);
  const before = ending(authored);
  const after = ending(spec);
  const was = before?.stages[before.stages.length - 1];
  const is = after?.stages[after.stages.length - 1];
  if (!was || !is || before!.id !== after!.id) return null;
  const same = (a: Stage) => (a.objective.ref === was.objective.ref && a.objective.to === was.objective.to) || (!!was.objective.to && [a.objective.ref, a.objective.to].includes(was.objective.to));
  if (after!.stages.some(same)) return null;
  const bare = (x: string) => x.replace(/[.!\s]+$/, "");
  return { was: bare(was.text), is: bare(is.text) };
}

function endingLine(authored: GameSpec, spec: GameSpec): string[] {
  const cut = endingCut(authored, spec);
  return cut ? [`The game now ends with "${cut.is}", not with "${cut.was}" as first written: that last step was removed to make the game playable.`] : [];
}

const shapeLost = (a: GameSpec, b: GameSpec) => (a.shape?.kind ?? "journey") !== (b.shape?.kind ?? "journey");

export function creatorChanges(authored: GameSpec, spec: GameSpec, extra: { renamed?: NameChange[] } = {}): string[] {
  const out: string[] = [...ideaLines(authored, spec), ...promiseNotes(authored, spec)];
  out.push(...renameLines(extra.renamed ?? [], spec));
  const handling = handlingLine(authored, spec);
  if (handling) out.push(handling);
  authored = peaceBase(authored);
  if (!shapeLost(authored, spec)) out.push(...endingLine(authored, spec));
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
