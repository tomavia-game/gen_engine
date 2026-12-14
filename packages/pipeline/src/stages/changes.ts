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
import { promiseNotes } from "./promises";

const MAX = 12;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const key = (st: GameSpec["quests"][number]["stages"][number]) => JSON.stringify([st.objective.type, st.objective.ref, st.objective.to, st.objective.n, (st.fail ?? []).map((f) => f.kind).sort(), st.timer ?? 0, (st.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === st.objective.ref)]);

export function creatorChanges(authored: GameSpec, spec: GameSpec): string[] {
  // What the request asked for and the game does not keep comes first, one plain sentence each:
  // "You asked for X; the game has Y, because Z." (stages/promises.ts).
  const out: string[] = promiseNotes(authored, spec);
  const regions = authored.regions.filter((r) => !spec.regions.some((x) => x.id === r.id)).map((r) => r.name);
  if (regions.length) out.push(`${regions.length === 1 ? "A place was" : "Places were"} cut to make the game playable: ${list(regions)}.`);
  const quests = authored.quests.filter((q) => !spec.quests.some((x) => x.id === q.id));
  const label = (q: GameSpec["quests"][number]) => `"${q.title}"`;
  if (quests.length) out.push(`${spec.open ? (quests.length === 1 ? "A mission was" : "Missions were") : quests.length === 1 ? "A quest was" : "Quests were"} cut to make the game playable: ${list(quests.map(label))}.`);
  for (const q of spec.quests) {
    const before = authored.quests.find((x) => x.id === q.id);
    if (!before || !q.mission) continue;
    const now = new Set(q.stages.map(key));
    const changed = before.stages.filter((s) => !now.has(key(s)));
    if (!changed.length) continue;
    const fished = q.stages.some((s) => (s.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === s.objective.ref) && before.stages.some((b) => b.objective.ref === s.objective.ref && !(b.begin ?? []).some((a) => a.do === "spawn_item" && a.ref === b.objective.ref)));
    out.push(`${label(q)} was made simpler to be playable${fished ? " (what was caught or grown is now found on the spot)" : ""}: ${q.stages.map((s) => s.text).join("; ")}.`);
  }
  return out.slice(0, MAX);
}
