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
import { castLines, fightLines, lockLines, placeLines, questStepLines, renameLines, type NameChange } from "./changes-lost";
import { beatNouns, CHALLENGE } from "./core";
import { missionLines } from "./changes-missions";
import { peaceBase, promiseNotes } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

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
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  // The kinds of challenge a kept place lost (its jumps, hazards, climbs): the genre of a place, said as plainly as a cut place (#38).
  for (const r of spec.open ? [] : spec.regions) {
    const before = authored.regions.find((x) => x.id === r.id);
    if (!before) continue;
    const lost = CHALLENGE.filter((k) => before.beats.some((b) => b.beat === k) && !r.beats.some((b) => b.beat === k));
    if (lost.length) out.push(`Parts of ${r.name} were cut to make the game playable: its ${beatNouns([...lost])}.`);
  }
  // Keys that went with opened locks (#67). The opened locks themselves are said once, by the lines below
  // ("The way to ... no longer needs ...", stream F's #48).
  if (!spec.open) {
    const keys = authored.items.filter((i) => i.kind === "key" && !spec.items.some((x) => x.id === i.id)).map((i) => i.name);
    if (keys.length) out.push(`${keys.length === 1 ? "A key was" : "Keys were"} cut because no lock needs ${keys.length === 1 ? "it" : "them"} any more: ${list(keys)}.`);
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
  out.push(...locks.lines, ...placeLines(authored, spec, locks.regions), ...m.ways, ...m.soft, ...m.counts, ...fightLines(authored, spec), ...questStepLines(authored, spec));
  return out.slice(0, MAX);
}
