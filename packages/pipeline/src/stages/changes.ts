/**
 * What the build changed from the game as written, in plain words for the creator
 * (`PipelineOutput.changes`, shown on the job as `Job.changes`). The repair ladders cut and
 * simplify to make a game playable; when what goes is something the prompt asked for (a
 * checklist entry of the brief) or a place, mission or step the plan showed, the creator is
 * told rather than left to find out in play. Every checklist entry the shipped game does not
 * meet gets a line, whether a repair broke it or the written game never had it.
 *
 * Deterministic: built from the two specs only.
 */
import type { GameSpec } from "@gen/spec";
import { castLines, fightLines, lockLines, placeLines, questStepLines, renameLines, type NameChange } from "./changes-lost";
import { peaceBase, promiseNotes, unmet } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const key = (st: GameSpec["quests"][number]["stages"][number]) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n, (st.fail ?? []).map((f) => f.kind).sort(), st.timer ?? 0, (st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === st.objective.ref)]);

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
  for (const q of spec.quests) {
    const before = authored.quests.find((x) => x.id === q.id);
    if (!before || !q.mission) continue;
    const now = new Set(q.stages.map(key));
    const changed = before.stages.filter((s) => !now.has(key(s)));
    if (!changed.length) continue;
    const fished = q.stages.some((s) => (s.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === s.objective.ref) && before.stages.some((b) => b.objective.ref === s.objective.ref && !(b.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === b.objective.ref)));
    out.push(`${label(q)} was made simpler to be playable${fished ? " (what was caught or grown is now found on the spot)" : ""}: ${q.stages.map((s) => s.text).join("; ")}.`);
  }
  // What the ladder took from what ships (issue #48): locks, the parts of a place, fights, quest steps.
  const locks = lockLines(authored, spec);
  out.push(...locks.lines, ...placeLines(authored, spec, locks.regions), ...fightLines(authored, spec), ...questStepLines(authored, spec));
  return out.slice(0, MAX);
}
