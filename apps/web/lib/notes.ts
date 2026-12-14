/**
 * What the creator is told about a finished job, as one list (design review 1, ruling 12).
 *
 * Several parts of the system have something to say once a game is done: what the build changed to
 * make it playable, what the revision did, what was reused from similar games, what the playtests
 * found for the chosen difficulty, how the visuals were covered and which models wrote it. Each of
 * them is one entry in `NOTE_SOURCES` that reads one field of the job; the progress screen and the
 * creator's note on the play page render the result with `JobNotes`. To add a section, add an entry:
 * no component changes.
 *
 * Pure: no React, no fetching.
 */
import type { Job } from "@gen/spec";
import { SAVANT_COPY } from "./models";

/** Plain lines from the visual plan's counts. Empty when the job has no plan (jobs made before it). */
export function visualLines(v: Job["visuals"]): string[] {
  if (!v || !v.reachable) return [];
  const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;
  const out = [`Checked ${things(v.reachable)} this game can show, such as a hurt enemy, an opened chest or a burning car: ${v.matched} use painted art, ${v.derived} are drawn by the engine.`];
  if (v.generated > 0) out.push(`Made ${v.generated} new ${v.generated === 1 ? "picture" : "pictures"} for this game.`);
  if (v.missing > 0) out.push(`${things(v.missing)} ${v.missing === 1 ? "has" : "have"} no picture yet.`);
  return out;
}

export interface JobNoteGroup {
  id: string;
  heading: string;
  /** One sentence under the heading that says what the list is. */
  lead?: string;
  lines: string[];
  tone?: "info" | "changed";
}

export interface NoteSource {
  id: string;
  heading: string;
  lead?: string;
  tone?: JobNoteGroup["tone"];
  /** The job field(s) it reads, for the README and for whoever looks for it. */
  reads: string;
  /** Also shown while the job has not finished (most notes only make sense once it is done). */
  whileRunning?: boolean;
  /** When a source has more lines than fit, the last shown line sums up the rest. */
  more?: (hidden: number) => string;
  from(job: Job): readonly (string | undefined | null)[] | undefined;
}

/** Lines shown at most per group, including a summing-up line. */
export const NOTE_GROUP_CAP = 6;
/** Lines shown at most over all groups; later groups give way to earlier ones. */
export const NOTE_TOTAL_CAP = 16;

/**
 * A field another stream has announced for `Job` but that is not on the type yet. Read loosely so the
 * source is ready the day the field lands, and returns nothing until then.
 */
function pending(job: Job, field: string): unknown {
  return (job as unknown as Record<string, unknown>)[field];
}

function stringList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** Plain-words versions of the developer notes in `job.cost.notes` that a creator should hear about. */
function modelNotice(job: Job): string[] {
  const out: string[] = [];
  if (job.model === "savant") out.push(`${SAVANT_COPY.tag}: a small, low-cost model wrote the text of this game, so it may be simpler than usual.`);
  if ((job.cost?.notes ?? []).some((n) => /^No ANTHROPIC_API_KEY/.test(n))) {
    out.push("Stand-in models wrote parts of this game because the usual ones were not available.");
  }
  return out;
}

/** The sources, in the order their groups are shown. */
export const NOTE_SOURCES: readonly NoteSource[] = [
  {
    id: "changes",
    heading: "What we changed to make it playable",
    lead: "The game differs from what you asked for in these ways:",
    tone: "changed",
    reads: "job.changes",
    more: (n) => `And ${n} more change${n === 1 ? "" : "s"} like these.`,
    from: (job) => job.changes,
  },
  {
    id: "revision",
    heading: "What your change did",
    tone: "changed",
    reads: "job.revision.changes",
    from: (job) => (job.revision?.outcome === "published" ? job.revision.changes : undefined),
  },
  {
    id: "reuse",
    heading: "Built on games like it",
    lead: "Your story and your ideas are new. These parts come from similar games in the gallery that played well:",
    reads: "job.reuse.lines",
    // A job whose library could not be read reused nothing: its one line has its own group below.
    from: (job) => (job.reuse?.library ? undefined : job.reuse?.lines),
  },
  {
    // The library of published games could not be read for this job (ReuseNote.library): said plainly,
    // under its own heading and with no lead, never under "Built on games like it".
    id: "library",
    heading: "Earlier games were not checked",
    reads: "job.reuse.lines",
    from: (job) => (job.reuse?.library ? job.reuse.lines : undefined),
  },
  {
    // Stream G: one plain sentence from the human playtest for the chosen difficulty (Job.playtest.line,
    // which the job runner takes from VerifyReport.human). Shown as written.
    id: "playtest",
    heading: "How it plays",
    reads: "job.playtest.line",
    from: (job) => {
      const line = job.playtest?.line?.trim();
      return line ? [line] : undefined;
    },
  },
  {
    // Stream B: the visual plan's coverage (`Job.visuals`, VisualCoverage): what the game can show and how it is drawn.
    id: "visuals",
    heading: "How it looks",
    reads: "job.visuals",
    from: (job) => visualLines(job.visuals),
  },
  {
    id: "model",
    heading: "Who wrote it",
    reads: "job.model, job.cost.notes",
    from: modelNotice,
  },
];

/** Trimmed, blank lines dropped, repeats (after trimming) dropped, order kept. */
export function cleanLines(lines: readonly (string | undefined | null)[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const l of lines ?? []) {
    const t = typeof l === "string" ? l.trim() : "";
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function capped(src: NoteSource, lines: string[], cap: number): string[] {
  if (lines.length <= cap) return lines;
  if (!src.more || cap < 2) return lines.slice(0, cap);
  return [...lines.slice(0, cap - 1), src.more(lines.length - (cap - 1))];
}

/** The notes for a job, group by group; empty when there is nothing to say. */
export function jobNotes(job: Job, sources: readonly NoteSource[] = NOTE_SOURCES): JobNoteGroup[] {
  const done = job.status === "done";
  const out: JobNoteGroup[] = [];
  let left = NOTE_TOTAL_CAP;
  for (const src of sources) {
    if (left <= 0) break;
    if (!done && !src.whileRunning) continue;
    const lines = capped(src, cleanLines(src.from(job)), Math.min(NOTE_GROUP_CAP, left));
    if (!lines.length) continue;
    left -= lines.length;
    out.push({
      id: src.id,
      heading: src.heading,
      ...(src.lead ? { lead: src.lead } : {}),
      lines,
      tone: src.tone ?? "info",
    });
  }
  return out;
}

/** The lines of one group, or none. */
export function noteLines(job: Job, id: string): string[] {
  return jobNotes(job).find((g) => g.id === id)?.lines ?? [];
}
