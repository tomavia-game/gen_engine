/**
 * A `job` stage written with no job (issue #77): the sim then takes any job, so "Finish 2
 * deliveries from Gutter Crew Camp" sent the player to drive taxi fares. Compile names the job
 * the mission's words point at: its kind ("deliveries" is a courier job), its name, or its
 * place; with no fit, the first job of the game. A stage line that does not name the job it now
 * runs is written from it, so the line, the guide and the job agree.
 */
import type { GameSpec, Quest } from "@gen/spec";

type Fix = (m: string) => void;

/** Words that name a job kind in a mission's text. */
export const JOB_KIND_WORDS: Record<string, RegExp> = {
  taxi: /\b(fares?|taxis?|cabs?|passengers?|cabbie)\b/i,
  courier: /\b(deliver|delivers|delivery|deliveries|parcels?|packages?|couriers?|drop[- ]?offs?|carry|carries)\b/i,
  vigilante: /\b(vigilante|patrols?|criminals?|clean up)\b/i,
  bounty: /\b(bount(y|ies)|wanted|marks?)\b/i,
  rampage: /\b(rampage|smash up|wreck)\b/i,
};

const words = (s: string) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3));

/** How well a job fits a mission's words: its kind in the stage line counts most, then its kind or name in the mission's text, then its place. */
function fit(spec: GameSpec, job: NonNullable<GameSpec["jobs"]>[number], stageText: string, all: string): number {
  let score = 0;
  const kind = JOB_KIND_WORDS[job.kind];
  if (kind?.test(stageText)) score += 6;
  else if (kind?.test(all)) score += 2;
  const w = words(all);
  if ([...words(job.name)].some((x) => w.has(x))) score += 2;
  const place = spec.regions.flatMap((r) => r.landmarks).find((l) => l.id === job.at)?.name ?? "";
  if (place && all.toLowerCase().includes(place.toLowerCase())) score += 1;
  return score;
}

/** The plain line of a job stage (the same words as compile's default for a job stage). */
export const jobLine = (name: string, n: number) => `Finish ${n > 1 ? `${n} runs` : "a run"} for ${name}`;

export function resolveJobRefs(spec: GameSpec, fix: Fix): void {
  const jobs = spec.jobs ?? [];
  if (!jobs.length) return;
  const text = (q: Quest) => `${q.title} ${q.desc}`;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "job" || o.ref) return;
      const all = `${st.text} ${text(q)}`;
      const ranked = jobs.map((j, i) => ({ j, i, s: fit(spec, j, st.text, all) })).sort((a, b) => b.s - a.s || a.i - b.i);
      const best = ranked[0]!;
      o.ref = best.j.id;
      const why = best.s > 0 || jobs.length === 1 ? "which its words name" : "its words fit no job";
      fix(`mission ${q.id} stage ${si + 1}: the job stage named no job; it runs ${best.j.id} (${best.j.kind}), ${why}`);
      // The line names the job it runs (and so its place), unless it already does.
      if (!st.text.toLowerCase().includes(best.j.name.toLowerCase())) st.text = jobLine(best.j.name, o.n);
    });
  }
}
