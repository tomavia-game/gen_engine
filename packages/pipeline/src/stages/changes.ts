/**
 * What the build changed from the game as written, in plain words for the creator
 * (`PipelineOutput.changes`, shown on the job as `Job.changes`). The repair ladders cut and
 * simplify to make a game playable; when what goes is something the prompt asked for (a
 * checklist entry of the brief) or a place, mission or step the plan showed, the creator is
 * told rather than left to find out in play. Every checklist entry the shipped game does not
 * meet gets a line, whether a repair broke it or the written game never had it. A mission
 * says what it lost, never only that it was "made simpler" (changes-missions.ts).
 *
 * Deterministic: built from the two specs only.
 */
import type { GameSpec } from "@gen/spec";
import { abilityLines, castLines, fightLines, lockLines, placeLines, questStepLines, renameLines, type NameChange } from "./changes-lost";
import { beatNouns, CHALLENGE } from "./core";
import { missionLines } from "./changes-missions";
import { peaceBase, promiseNotes, unmet } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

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

/** `renamed`: the names the protected-names pass changed when the game was built (Built.names, stages/repair.ts). */
export function creatorChanges(authored: GameSpec, spec: GameSpec, extra: { renamed?: NameChange[] } = {}): string[] {
  // What the request asked for and the game does not keep comes first, one plain sentence each:
  // "You asked for X; the game has Y, because Z." (stages/promises.ts).
  const out: string[] = promiseNotes(authored, spec);
  out.push(...renameLines(extra.renamed ?? [], spec));
  // Everything below says what the ladder cut "to make the game playable". In a game that
  // promised no fighting, the fights went for the promise (the note above names them), so the
  // comparison starts from the written game without them.
  authored = peaceBase(authored);
  out.push(...endingLine(authored, spec));
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  // What a kept place lost (its jumps, hazards, climbs, locked doors) and the locks opened are said once, by
  // lockLines and placeLines below (#48), which cover what #38 and #67 first wrote here. The keys that went
  // with opened locks (#67) are said here, unless the request's own key line already has its promise note.
  if (!spec.open) {
    const keys = authored.items.filter((i) => i.kind === "key" && !spec.items.some((x) => x.id === i.id)).map((i) => i.name);
    const told = unmet(spec).some((u) => u.item.check === "has_item_kind" && u.item.ref === "key") && out.some((l) => /^You asked for/.test(l) && /\bkeys?\b/i.test(l));
    if (keys.length && !told) out.push(`${keys.length === 1 ? "A key was" : "Keys were"} cut because no lock needs ${keys.length === 1 ? "it" : "them"} any more: ${list(keys)}.`);
  }
  const quests = authored.quests.filter((q) => !spec.quests.some((x) => x.id === q.id));
  const label = (q: GameSpec["quests"][number]) => `"${q.title}"`;
  if (quests.length) out.push(`${spec.open ? (quests.length === 1 ? "A mission was" : "Missions were") : quests.length === 1 ? "A quest was" : "Quests were"} cut to make the game playable: ${list(quests.map(label))}.`);
  out.push(...castLines(authored, spec));
  // Open-world missions: each step that changed kind or went, named from the before and after objective
  // (changes-missions.ts), then the locks, the parts of a place, tools and recipes, lost limits, counts and fights.
  const m = missionLines(authored, spec);
  out.push(...m.steps);
  // What the ladder took from what ships (issue #48): locks, the parts of a place, fights, quest steps.
  const locks = lockLines(authored, spec);
  out.push(...abilityLines(authored, spec));
  out.push(...locks.lines, ...placeLines(authored, spec, locks.regions), ...m.ways, ...m.soft, ...m.counts, ...fightLines(authored, spec), ...questStepLines(authored, spec));
  // One sentence once: two steps of a mission that lost the same count read the same (lagoon-cup, round D: "You now need 3 Brass Pennants, not 6" twice).
  return [...new Set(out)].slice(0, MAX);
}
