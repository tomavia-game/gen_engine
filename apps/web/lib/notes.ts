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
import type { Job, VisualBaseItem, VisualBaseOutcome } from "@gen/spec";
import { VISUAL_STATE_WORDS } from "@gen/spec";
import { SAVANT_COPY } from "./models";

type Visuals = NonNullable<Job["visuals"]>;
type StateRow = Visuals["items"][number];
type BaseRow = VisualBaseItem;

/** "a, b and c". */
function andList(xs: readonly string[]): string {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
}

/** A name as it reads inside a sentence: "The Rime Warden" becomes "the Rime Warden". */
const midSentence = (name: string): string => name.trim().replace(/^The\s/, "the ");

/** States that are a thing's resting look: true, but no example of what the game can show. */
const RESTING = new Set(["object.closed", "object.off"]);

/**
 * Up to three examples of what THIS game can show, from the plan's own rows (which come most seen first:
 * the reach walk orders them by how often a player meets each state). One per family and one per kind of
 * state, so the three differ; the hero's own states are left out (every game has them). A row whose state
 * has no plain words is skipped: no example is better than a wrong one.
 */
export function stateExamples(items: readonly StateRow[] | undefined, max = 3): string[] {
  const out: string[] = [];
  const families = new Set<string>();
  const kinds = new Set<string>();
  for (const it of items ?? []) {
    if (out.length >= max) break;
    const words = VISUAL_STATE_WORDS[it.state];
    const [family = "", kind = ""] = it.state.split(".");
    if (!words || family === "player" || RESTING.has(it.state) || families.has(family) || kinds.has(kind)) continue;
    families.add(family);
    kinds.add(kind);
    out.push(it.name?.trim() ? words.named.replace("{name}", midSentence(it.name)) : words.plain);
  }
  return out;
}

/** Plain words for a kind of slot, when the record carries no name for the thing. */
const SLOT_WORDS: Record<string, string> = {
  enemy: "an enemy", boss: "a boss", npc: "a character", ped: "a passer-by", item: "an item", weapon: "a weapon",
  vehicle: "a vehicle", creature: "an animal", proj: "a shot", block: "a block",
};

/**
 * What the creator calls a slot's thing: the hero, the game's own name for it, else its id read as words when the
 * id is plain words ("ink_blot": Ink Blot; ids are made from names), else the kind of thing.
 */
export function thingName(r: Pick<BaseRow, "slot" | "name">): string {
  if (r.slot === "player") return "the hero";
  if (r.name?.trim()) return midSentence(r.name);
  const [head = "", id = ""] = r.slot.split(":");
  if (/^[a-z]+(_[a-z]+)*$/.test(id) && head !== "proj") return id.split("_").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
  return SLOT_WORDS[head] ?? "a thing";
}

/** Up to `max` distinct names; the caller states the count. */
function names(rows: readonly Pick<BaseRow, "slot" | "name">[], max = 3): string[] {
  return [...new Set(rows.map(thingName))].slice(0, max);
}

/**
 * Why things kept a library picture that does not fit, in plain words, one per outcome. `not_asked` says nothing
 * a creator can use, so it has no line.
 */
export const OUTCOME_WORDS: Partial<Record<VisualBaseOutcome, string>> = {
  not_eligible: "vehicles, shots and things seen only briefly are never drawn new",
  allowance: "this game's number of new pictures went to the things you see most",
  dollar_cap: "the spending limit for new pictures was reached",
  deadline: "the build ran out of time before their turn came",
  failed: "drawing a new picture failed",
  rejected: "a new picture was drawn but showed the wrong thing, so it was thrown away",
  images_off: "new pictures were switched off for this game",
};

/** Why the poor fits keep their library picture, most common first (ties: the most prominent first). */
export function reasons(rows: readonly BaseRow[]): { outcome: VisualBaseOutcome; n: number }[] {
  const counts = new Map<VisualBaseOutcome, number>();
  for (const r of rows) if (r.outcome && OUTCOME_WORDS[r.outcome]) counts.set(r.outcome, (counts.get(r.outcome) ?? 0) + 1);
  return [...counts].map(([outcome, n]) => ({ outcome, n })).sort((a, b) => b.n - a.n);
}

/** One line: why they keep the library picture; the main reason, and a second one when they do not all share it. */
function reasonLine(rows: readonly BaseRow[], count: number): string | undefined {
  const rs = reasons(rows);
  const [first, second] = rs;
  if (!first) return undefined;
  if (first.n === count) return `${count === 1 ? "It keeps" : "They keep"} the library picture because ${OUTCOME_WORDS[first.outcome]}.`;
  if (first.n * 2 > count) return `Most keep it because ${OUTCOME_WORDS[first.outcome]}.`;
  return `Some keep it because ${OUTCOME_WORDS[first.outcome]}${second ? `; some because ${OUTCOME_WORDS[second.outcome]}` : ""}.`;
}

/** "a, b and c", or "a, b, c and 2 more" when the count is larger than the names shown. */
function withMore(shown: readonly string[], count: number): string {
  return count > shown.length ? `${shown.join(", ")} and ${count - shown.length} more` : andList(shown);
}

const pictures = (n: number) => `${n} new ${n === 1 ? "picture" : "pictures"}`;
const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;

/** The base-art lines: what was drawn new, what kept a library picture that fits badly and why, what has none. */
function baseLines(v: Visuals): string[] {
  const b = v.base;
  if (!b) return [];
  const out: string[] = [];
  const madeStates = (v.stateImages ?? []).filter((s) => s.how === "made");
  const made = v.madeNewArt ?? b.generated + madeStates.length;
  if (made > 0) {
    const list = [...names(b.made ?? []), ...madeStates.map((s) => VISUAL_STATE_WORDS[s.state]?.plain).filter((x): x is string => !!x)];
    const shown = [...new Set(list)].slice(0, 3);
    out.push(`Made ${pictures(made)} for this game${shown.length ? `: ${withMore(shown, made)}` : ""}.`);
  }
  // Pictures the judge could not look at (it failed, timed out or had no time or money left) are kept on the
  // measured checks alone: the creator hears so, with the things named when the record marks them.
  const unchecked = b.judged?.notJudged ?? 0;
  if (unchecked > 0) {
    const shown = names((b.made ?? []).filter((r) => r.checked === false));
    out.push(`${pictures(unchecked)} could not be checked and ${unchecked === 1 ? "is" : "are"} used as drawn${shown.length ? `: ${withMore(shown, unchecked)}` : ""}.`);
  }
  const poorRows = b.items.filter((r) => r.how === "poor" || r.how === "wrong_kind");
  const poor = b.poor + (b.wrong_kind ?? 0);
  if (poor > 0) {
    const shown = names(poorRows);
    out.push(`${things(poor)} still ${poor === 1 ? "uses a library picture that does not fit it" : "use a library picture that does not fit them"} well${shown.length ? `: ${withMore(shown, poor)}` : ""}.`);
    const why = reasonLine(poorRows, poor);
    if (why) out.push(why);
  }
  if (b.none > 0) {
    const shown = names(b.items.filter((r) => r.how === "none"));
    out.push(`${things(b.none)} ${b.none === 1 ? "has" : "have"} no picture, so the engine draws a plain shape${shown.length ? `: ${withMore(shown, b.none)}` : ""}.`);
  }
  return out;
}

/**
 * The "How it looks" lines. The first says what the game can show, with examples from this game's own states
 * (never fixed ones: a clock tower with no cars was told about a burning car). Then the base art (when the
 * record has it): what was drawn new, what still uses a library picture that fits badly and the main reason.
 * Empty when the job has no plan (jobs made before it). At most NOTE_GROUP_CAP lines, the most useful first.
 */
export function visualLines(v: Job["visuals"]): string[] {
  if (!v || !v.reachable) return [];
  const ex = stateExamples(v.items);
  const out = [`Checked ${things(v.reachable)} this game can show${ex.length ? `, such as ${andList(ex)}` : ""}: ${v.matched} use painted art, ${v.derived} are drawn by the engine.`];
  if (v.base) out.push(...baseLines(v));
  else if (v.generated > 0) out.push(`Made ${pictures(v.generated)} for this game.`);
  if (v.missing > 0) out.push(v.base ? `${v.missing} of the things it can show ${v.missing === 1 ? "has" : "have"} no picture yet.` : `${things(v.missing)} ${v.missing === 1 ? "has" : "have"} no picture yet.`);
  return out.slice(0, NOTE_GROUP_CAP);
}

export interface JobNoteGroup {
  id: string;
  heading: string;
  /** One sentence under the heading that says what the list is. */
  lead?: string;
  lines: string[];
  tone?: "info" | "changed";
}

/** The line that says a new picture is used without having been checked (visualLines). */
export const UNCHECKED_LINE = /could not be checked/;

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
  /** Lines of `from` that are shown whatever the caps leave (what was not done); they come first in the group. */
  must?(job: Job): readonly string[];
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

/** Why the last look at the game did not happen, in plain words (Job.visualCheck.skipped). */
const SKIPPED_LOOK: Record<NonNullable<NonNullable<Job["visualCheck"]>["skipped"]>, string> = {
  late: "this page did not finish drawing the preview in time",
  none: "this page could not draw a preview of it",
  behind: "the build had no time left for it",
  model: "the service that looks at the pictures did not answer",
};

/**
 * One line when the build's last step, a look at the game as this page drew it, did not happen (issue #185: the
 * progress screen waited at "Final look" and then said the game was ready, with no word that nothing was looked
 * at). Nothing when it ran, and nothing for a job made before the field.
 */
export function visualCheckLine(job: Pick<Job, "visualCheck">): string[] {
  const v = job.visualCheck;
  if (!v || v.ran || !v.skipped) return [];
  return [`The final look at the finished game was skipped: ${SKIPPED_LOOK[v.skipped] ?? "it could not be done"}. The game is as the playtests left it; nothing was checked by eye.`];
}

/** The sources, in the order their groups are shown. */
export const NOTE_SOURCES: readonly NoteSource[] = [
  {
    id: "changes",
    heading: "What we changed to make it playable",
    lead: "The game differs from what you asked for in these ways:",
    tone: "changed",
    reads: "job.changes",
    // Every line is shown (issue #48): each one is something the creator asked for or was shown and did not
    // get, and "and 3 more like these" hid exactly the cuts they had to find out in play. The build caps its
    // own list (pipeline stages/changes.ts), so this cannot run away.
    must: (job) => job.changes ?? [],
    from: () => undefined,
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
    from: (job) => [...visualCheckLine(job), ...visualLines(job.visuals)],
    // What was NOT done is never the line that is cut: a picture used unchecked, or a final look that did not
    // happen (issue #185), is said whatever the caps leave.
    must: (job) => [...visualCheckLine(job), ...visualLines(job.visuals).filter((l) => UNCHECKED_LINE.test(l))],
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
    if (!done && !src.whileRunning) continue;
    // Lines that must show are outside both caps; the rest of the group shares what the caps leave.
    const must = cleanLines(src.must?.(job));
    if (left <= 0 && !must.length) continue;
    const room = Math.max(0, Math.min(NOTE_GROUP_CAP, left) - must.length);
    const rest = cleanLines(src.from(job)).filter((l) => !must.includes(l));
    const lines = [...must, ...(room > 0 ? capped(src, rest, room) : [])];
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
