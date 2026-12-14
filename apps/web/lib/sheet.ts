/**
 * Pure logic of the design sheet and the plan review (docs/FLESHOUT.md, O1): how the
 * job's questions are laid out, what each kind of answer looks like, and the request
 * bodies. Free of React so it can be unit tested.
 *
 * Questions arrive from intake with `kind` ("one" when absent), `group`, `help` and
 * `advanced`. Up-front questions show in their groups; advanced ones sit under "More
 * options"; text questions (the creator's note) are shown last, outside the groups.
 */
import { PLAN_LIMITS, controlsEmpty, type ControlsSpec, type Job, type OnboardingQuestion, type StartJobRequest } from "@gen/spec";

export const GROUP_ORDER = ["World", "Play", "Story", "Systems"] as const;

export interface SheetSection {
  group: string;
  questions: OnboardingQuestion[];
}

export interface SheetLayout {
  /**
   * The question that answers the sheet's notice (Job.notice, #8): when the idea asks for a kind of game
   * that cannot be made yet, the genre question offering the closest games sits right under the notice.
   */
  lead?: OnboardingQuestion;
  upFront: SheetSection[];
  advanced: SheetSection[];
  /** The free-text question, if the sheet has one. */
  note?: OnboardingQuestion;
}

export const kindOf = (q: Pick<OnboardingQuestion, "kind">): "one" | "many" | "text" => q.kind ?? "one";

/** True for a question whose options are best shown as cards with a description each (the camera). */
export const isCardQuestion = (q: Pick<OnboardingQuestion, "id" | "options">): boolean => q.id === "camera" && q.options.every((o) => !!o.hint);

function sections(qs: OnboardingQuestion[]): SheetSection[] {
  const order = (g: string) => {
    const i = (GROUP_ORDER as readonly string[]).indexOf(g);
    return i < 0 ? GROUP_ORDER.length : i;
  };
  const groups = [...new Set(qs.map((q) => q.group ?? ""))].sort((a, b) => order(a) - order(b));
  return groups.map((group) => ({ group, questions: qs.filter((q) => (q.group ?? "") === group) }));
}

/** The question the notice leads into: the genre choice, when the job carries a notice. */
export const NOTICE_QUESTION = "genre";

export function layoutSheet(questions: readonly OnboardingQuestion[], opts: { notice?: string } = {}): SheetLayout {
  const lead = opts.notice?.trim() ? questions.find((q) => q.id === NOTICE_QUESTION && kindOf(q) !== "text") : undefined;
  const choices = questions.filter((q) => kindOf(q) !== "text" && q !== lead);
  const note = questions.find((q) => kindOf(q) === "text");
  return {
    ...(lead ? { lead } : {}),
    upFront: sections(choices.filter((q) => !q.advanced)),
    advanced: sections(choices.filter((q) => q.advanced)),
    ...(note ? { note } : {}),
  };
}

/** Every question's default: "Surprise me" sends these. Text questions default to "". */
export function defaultAnswers(job: Pick<Job, "questions">): Record<string, string> {
  return Object.fromEntries((job.questions ?? []).map((q) => [q.id, kindOf(q) === "text" ? "" : q.default]));
}

/** The ids of a "many" answer. */
export function manyIds(answer: string | undefined): string[] {
  return (answer ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** Tick or untick one option of a "many" question, in option order, never past `max`. */
export function toggleMany(q: Pick<OnboardingQuestion, "options" | "max">, answer: string | undefined, id: string): string {
  const on = new Set(manyIds(answer));
  if (on.has(id)) on.delete(id);
  else if (q.max === undefined || on.size < q.max) on.add(id);
  return q.options.filter((o) => on.has(o.id)).map((o) => o.id).join(",");
}

/** A "many" question is full when `max` options are ticked; the rest are disabled. */
export function manyFull(q: Pick<OnboardingQuestion, "max">, answer: string | undefined): boolean {
  return q.max !== undefined && manyIds(answer).length >= q.max;
}

export function noteLimit(q: Pick<OnboardingQuestion, "max"> | undefined): number {
  return q?.max ?? PLAN_LIMITS.notesChars;
}

/** "120/600", and whether the text is over the limit (the textarea's maxLength normally prevents it). */
export function counter(text: string, max: number): { label: string; over: boolean } {
  return { label: `${text.length}/${max}`, over: text.length > max };
}

export interface StartOptions {
  mature: boolean;
  notes?: string;
  review: boolean;
  /** The Controls section's bindings (sparse); sent only when something differs from the defaults. */
  controls?: ControlsSpec;
}

/**
 * Body of POST /api/jobs/:id/start. The note goes in `notes` (not as a text answer),
 * `mature` only when ticked on a job that asked, `review` only when on, `controls` only
 * when not empty.
 */
export function startRequest(job: Pick<Job, "questions" | "mature">, answers: Record<string, string>, opts: StartOptions): StartJobRequest {
  const text = new Set((job.questions ?? []).filter((q) => kindOf(q) === "text").map((q) => q.id));
  const clean = Object.fromEntries(Object.entries(answers).filter(([id]) => !text.has(id)));
  const notes = (opts.notes ?? "").trim();
  const asks = (job.mature?.themes?.length ?? 0) > 0;
  return {
    answers: clean,
    ...(opts.mature && asks ? { mature: true } : {}),
    ...(notes ? { notes } : {}),
    ...(opts.review ? { review: true } : {}),
    ...(opts.controls && !controlsEmpty(opts.controls) ? { controls: opts.controls } : {}),
  };
}

/**
 * Answers from an earlier job of the same idea that still fit a fresh job's sheet (a retry):
 * unknown questions and options that are not offered any more are dropped, so the server
 * fills those with the fresh defaults instead of refusing the start.
 */
export function carryAnswers(questions: readonly OnboardingQuestion[], answers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const q of questions) {
    const a = answers[q.id];
    if (a === undefined) continue;
    const kind = kindOf(q);
    if (kind === "text") continue;
    if (kind === "many") {
      const ok = manyIds(a).filter((id) => q.options.some((o) => o.id === id)).slice(0, q.max ?? Infinity);
      out[q.id] = ok.join(",");
    } else if (q.options.some((o) => o.id === a)) out[q.id] = a;
  }
  return out;
}

/* ------------------------------------------------------------- plan review */

/** Revisions left for this plan. */
export function roundsLeft(job: Pick<Job, "planRound">): number {
  return Math.max(0, PLAN_LIMITS.rounds - (job.planRound ?? 0));
}

export function roundsLabel(job: Pick<Job, "planRound">): string {
  const n = roundsLeft(job);
  return n === 0 ? "No changes left: build it or start over with a new idea." : n === 1 ? "One change left." : `${n === 2 ? "Two" : n === 3 ? "Three" : n} changes left.`;
}

const VIEWS: Record<string, string> = { side: "Side view", top: "Top-down", open: "Open world" };
const CAMERAS: Record<string, string> = { overhead: "camera from above", chase: "camera behind your shoulder", first: "first person" };

/** "Open world, first person" for the plan's header. */
export function viewLabel(plan: { view: string; camera?: string }): string {
  const v = VIEWS[plan.view] ?? plan.view;
  const c = plan.camera ? CAMERAS[plan.camera] ?? plan.camera : "";
  return c ? `${v}, ${c}` : v;
}

export function minutesLabel(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  return `About ${m} minute${m === 1 ? "" : "s"} to play`;
}
