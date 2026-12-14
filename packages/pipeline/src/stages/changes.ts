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
import { beatNouns, CHALLENGE } from "./core";
import { promiseNotes } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const key = (st: GameSpec["quests"][number]["stages"][number]) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n, (st.fail ?? []).map((f) => f.kind).sort(), st.timer ?? 0, (st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === st.objective.ref)]);

/** `renamed`: the names the protected-names pass changed when the game was built (Built.names, stages/repair.ts). */
export function creatorChanges(authored: GameSpec, spec: GameSpec, extra: { renamed?: NameChange[] } = {}): string[] {
  // What the request asked for and the game does not keep comes first, one plain sentence each:
  // "You asked for X; the game has Y, because Z." (stages/promises.ts).
  const out: string[] = promiseNotes(authored, spec);
  out.push(...renameLines(extra.renamed ?? [], spec));
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  // The kinds of challenge a kept place lost (its jumps, hazards, climbs): the genre of a place, said as plainly as a cut place (#38).
  for (const r of spec.open ? [] : spec.regions) {
    const before = authored.regions.find((x) => x.id === r.id);
    if (!before) continue;
    const lost = CHALLENGE.filter((k) => before.beats.some((b) => b.beat === k) && !r.beats.some((b) => b.beat === k));
    if (lost.length) out.push(`Parts of ${r.name} were cut to make the game playable: its ${beatNouns([...lost])}.`);
  }
  // Locks that were opened and the keys that went with them (#67), for places and doors that still exist.
  if (!spec.open) {
    const opened = [
      ...authored.regions.flatMap((r) => r.connections.filter((c) => c.gate && c.gate.kind !== "boss").filter((c) => {
        const now = spec.regions.find((x) => x.id === r.id)?.connections.find((x) => x.to === c.to);
        return now && !now.gate;
      }).map((c) => `the way into ${authored.regions.find((x) => x.id === c.to)?.name ?? c.to}`)),
      ...authored.objects.filter((o) => o.gate && o.gate.kind !== "boss" && spec.objects.some((x) => x.id === o.id && !x.gate)).map((o) => o.name),
    ];
    const uniq = [...new Set(opened)];
    if (uniq.length) out.push(`${uniq.length === 1 ? "A lock was" : "Locks were"} opened to make the game playable: ${list(uniq)}.`);
    const keys = authored.items.filter((i) => i.kind === "key" && !spec.items.some((x) => x.id === i.id)).map((i) => i.name);
    if (keys.length) out.push(`${keys.length === 1 ? "A key was" : "Keys were"} cut because no lock needs ${keys.length === 1 ? "it" : "them"} any more: ${list(keys)}.`);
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
