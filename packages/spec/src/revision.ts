/**
 * Revising a game after it is generated (docs/feedback/streams/e-revise.md).
 *
 * The creator of a game asks for a change in their own words. The pipeline changes the
 * parts of the spec the request points at, proves the changed game with the bots like a
 * new one, and the server publishes it as the next version of the same game at the same
 * address. A revision that cannot be proved changes nothing.
 *
 *   POST /api/games/:id/revise   { editToken, prompt }  -> { job, game }
 *   GET  /api/games/:id          with the edit token (x-edit-token) -> game.revisions
 *
 * Everything here is additive: a job without `revision` and a game without `revisions`
 * behave exactly as before.
 */
import type { GameBundle, JobCost } from "./api";
import type { MatureTheme } from "./vocab";
import type { BuildRecord, PipelineHost } from "./pipeline";
import type { VerifyReport } from "./verify";

/**
 * The most lines of each never-folded kind a revision's change list can carry (capChangeLines `always`): the
 * pipeline folds each kind beyond its bound into one line (pipeline revise/fold.ts). Their sum, plus the one fold
 * line of the ordinary lines, is the longest list the pipeline can produce: REVISION_LIMITS.changeLinesMax.
 */
export const REVISION_NEVER_CUT = {
  alreadyNamed: 3, missing: 3, truth: 3, retuned: 3, balance: 4, keptStrength: 1, settles: 5, notRebuilt: 1, review: 1, map: 1,
} as const;
const NEVER_CUT_MAX = Object.values(REVISION_NEVER_CUT).reduce((a, b) => a + b, 0);

/** Limits of revising, shared by the server and the web app. */
export const REVISION_LIMITS = {
  /**
   * Edit prompts per game (design-review-1 ruling 17: "max 3 edit prompts per game"). Every
   * prompt that starts a revision job counts, whatever its outcome (see REVISION_COUNTED),
   * except one that ends by an engine or provider fault ("failed": refunded), one the
   * pipeline turns away before any paid work ("unsupported", "refused" with
   * RevisionOutput.worked false) and one stopped by a fault the game had before the edit
   * (RevisionOutput.preexisting). A "refused" or "unsupported" that comes after the rewrite
   * or the playtests counts (code review 5, finding 1). A request turned away in the route
   * (validation, the content check, a revision already running, this limit) never counts.
   * The count is taken in the route when the job is created (atomic counters, not the game
   * record, code-review-1 Major 3 and 5) and given back once when the job ends in a way that
   * does not count. JobRevision.counted says which it was.
   */
  perGame: 3,
  /** Revision jobs that may ever start for one game: three counted and six given back. Then editing the game is reported broken. */
  jobsPerGame: 9,
  /** Longest revision request, in characters. */
  promptChars: 400,
  /** Requests per game per day that reach the content check, counted whatever their outcome: the outer guard, so refunded attempts cannot be repeated without end. */
  attemptsPerDay: 8,
  /** Lines of "what changed" kept per history entry, and their length. */
  changeLines: 8,
  /**
   * Hard safety bound on a stored list, which the pipeline's output can never reach past: its never-folded lines
   * (at most the sum of REVISION_NEVER_CUT, 25) and one "And N more changes." line, or `changeLines` when they are
   * fewer. The server and the web keep a list up to this; only the pipeline's cap decides what is folded.
   */
  changeLinesMax: Math.max(8, NEVER_CUT_MAX + 1) as number,
  changeChars: 200,
} as const;

/**
 * Lines of "what changed" as the history keeps them (study 2026-12-14-b, issue #203 and the review of round C, B2).
 * Two classes of line:
 * - `always`: what was not done, what the game lacks, the truth gate's corrections, re-balances and balance that
 *   moved, a map laid out again, settles. They come first and are never folded, even past `changeLines`.
 * - the ordinary lines (`lines`): fill what is left of `changeLines`; when they do not fit, the last slot says how
 *   many were left out ("And 3 more changes."), counting ordinary lines only.
 * Duplicates are dropped and each line is clipped to `changeChars`. The server and the web keep such a list as it
 * is, up to `changeLinesMax`.
 */
export function capChangeLines(lines: readonly string[], o: { always?: readonly string[]; max?: number; chars?: number } = {}): string[] {
  const max = o.max ?? REVISION_LIMITS.changeLines;
  const chars = o.chars ?? REVISION_LIMITS.changeChars;
  const seen = new Set<string>();
  const clean = (xs: readonly string[]) => xs
    .map((l) => l.trim())
    .map((l) => (l.length <= chars ? l : `${l.slice(0, chars - 1).replace(/[\s,;:]+\S*$/, "")}…`))
    .filter((l) => l && !seen.has(l) && (seen.add(l), true));
  const always = clean(o.always ?? []);
  const ordinary = clean(lines);
  const room = max - always.length;
  if (ordinary.length <= Math.max(0, room)) return [...always, ...ordinary];
  const kept = Math.max(0, room - 1);
  const more = ordinary.length - kept;
  return [...always, ...ordinary.slice(0, kept), `And ${more} more ${more === 1 ? "change" : "changes"}.`];
}


/**
 * What a request touches. One request usually touches several.
 *   text      names, dialogue, goal, intro, item text, win and lose text
 *   balance   how hard the game, a boss or an enemy is, with nothing else rewritten
 *   enemies   enemies and bosses: which there are, what they are, how they fight
 *   items     items, weapons, upgrades, shops, recipes
 *   missions  quests and missions: stages, order, rewards
 *   places    regions and districts: biome, layout, landmarks, what stands where
 *   look      palettes, treatment, HUD theme, music, how characters and things look
 */
export const REVISION_AREAS = ["text", "balance", "enemies", "items", "missions", "places", "look"] as const;
export type RevisionArea = (typeof REVISION_AREAS)[number];

/**
 * How a revision ended.
 *   published    the changed game was proved and is the game's new version
 *   refused      the request, or the game it would make, breaks the content limits. Usually decided before
 *                any work; the whole-game limits check can also end a run after the rewrite (then `worked`).
 *   unsupported  the request asks for something the engine cannot do. Usually decided at the first step;
 *                a few cases (removing what the game is won by) are only seen once the rewrite is in (then `worked`).
 *   unchanged    the request changed nothing in the game (it already is that way)
 *   unproven     the changed game could not be proved playable; the current version stays
 *   failed       something went wrong on our side (engine or provider); the current version stays
 * "published", "unproven" and "unchanged" always use one of the game's REVISION_LIMITS.perGame
 * edits (the work was done; design-review-1 ruling 17); "failed" never does (a fault, refunded).
 * "refused" and "unsupported" use one only when they came after paid work (RevisionOutput.worked,
 * code review 5 finding 1). An ending caused by a fault the game had before the edit
 * (RevisionOutput.preexisting), or one the engine could not make as asked (RevisionOutput.uncounted), never uses one. The server applies this rule and writes the
 * answer on the job as JobRevision.counted.
 */
export type RevisionOutcome = "published" | "refused" | "unsupported" | "unchanged" | "unproven" | "failed";

/**
 * The outcomes that always use one of a game's edits. "refused" and "unsupported" are not in it
 * but use one when they came after paid work (RevisionOutput.worked); read JobRevision.counted
 * for the answer about one job.
 */
export const REVISION_COUNTED: readonly RevisionOutcome[] = ["published", "unproven", "unchanged"];

/** Whether a revision that ended this way always uses one of the game's edits (see REVISION_COUNTED). */
export const revisionCounts = (outcome: RevisionOutcome): boolean => REVISION_COUNTED.includes(outcome);

/** Body of POST /api/games/:id/revise. */
export interface ReviseGameRequest {
  editToken: string;
  /** What to change, in the creator's words (at most REVISION_LIMITS.promptChars). Checked like a prompt. */
  prompt: string;
}

/** One counted edit prompt (see REVISION_COUNTED), as the creator's history shows it. */
export interface RevisionEntry {
  /** 1 for the first counted edit of the game. */
  n: number;
  /** When it ended (ms since the epoch). */
  at: number;
  /** The creator's request. */
  prompt: string;
  /** The game's version after the attempt (GameRecord.version); unchanged when nothing was published. */
  version: number;
  /** What changed, in plain words. Empty when nothing was published. */
  changes: string[];
  areas?: RevisionArea[];
  /** How it ended. Absent means "published" (entries stored before every counted prompt was listed). */
  outcome?: RevisionOutcome;
  /** Player-facing: why nothing was changed, when the outcome is not "published". */
  reason?: string;
}

/**
 * The revisions of a game. On GameRecord.revisions, returned only to the holder of the
 * edit token: players who are not the creator see none of it.
 */
export interface RevisionInfo {
  /** Edit prompts used so far (counted outcomes only, see REVISION_COUNTED). */
  used: number;
  /** REVISION_LIMITS.perGame at the time of the answer. */
  limit: number;
  /** Counted edit prompts, oldest first: published ones and those that ended unproven or unchanged. */
  history: RevisionEntry[];
  /** The job of a revision that is running now, if any; poll GET /api/jobs/:id. */
  activeJobId?: string;
}

/** On Job.revision: this job revises an existing game instead of making a new one. */
export interface JobRevision {
  gameId: string;
  /** Which counted edit of the game this would be (RevisionInfo.used + 1, so 1 to REVISION_LIMITS.perGame). */
  n: number;
  /** Set when the job has ended. */
  outcome?: RevisionOutcome;
  /** Once published: what changed, in plain words (the same lines as the history entry). */
  changes?: string[];
  /** Once published: the version it made. */
  version?: number;
  /** Set when the revision was dropped because the game was changed somewhere else meanwhile (outcome "failed", not counted). */
  superseded?: boolean;
  /** When the outcome is not "published": what the creator could ask for instead, in plain words. */
  suggestions?: string[];
  /**
   * Set when the job has ended: whether it used one of the game's edits. Absent on jobs that
   * ended before it existed: read revisionCounts(outcome) then.
   */
  counted?: boolean;
}

/** What the host gives runRevision. */
export interface RevisionInput {
  jobId: string;
  gameId: string;
  /** The creator's request, already checked against the content limits by the host (CheckNotes). */
  prompt: string;
  /** The game as it is now. */
  bundle: GameBundle;
  /** Which revision this would be. */
  n: number;
  /** The game was made with the creator's 18+ confirmation: mature themes stay written plainly. */
  mature?: boolean;
  /** Earlier revision requests of this game, oldest first, so a new one does not undo them by accident. */
  earlier?: string[];
}

/**
 * What runRevision returns. Small and typed on purpose: the server stores it and the evals
 * count it per model.
 */
export interface RevisionOutput {
  /** "published" here means "proved and ready to publish": `bundle` and `report` are set. */
  outcome: Exclude<RevisionOutcome, "failed">;
  /** What the request was read as touching. */
  areas: RevisionArea[];
  /** The proved, changed game. Present exactly when outcome is "published". */
  bundle?: GameBundle;
  report?: VerifyReport;
  /** What changed between the game before and the game after, in plain words for the creator. */
  changes: string[];
  /** Player-facing: why nothing was changed, when outcome is not "published". */
  reason?: string;
  /** What the creator could ask for instead, in plain words. */
  suggestions?: string[];
  /**
   * The revised game's reference card (reference.ts), `version` left at 0. The host passes it to
   * the publish function so the stored card describes the revised game, not the one before.
   */
  reference?: import("./reference").ReferenceCard;
  /** Mature themes the request added (as intake reports them). */
  mature?: MatureTheme[];
  /**
   * Edit work was done before this outcome: rewrite calls or playtests ran. A "refused" or
   * "unsupported" with `worked` uses one of the game's edits (code review 5, finding 1). Absent
   * (an older pipeline): the server reads `stats.editCalls > 0 || stats.ladder` as work done.
   */
  worked?: boolean;
  /**
   * The ending was caused by a fault the game had before the edit (the engine's own repairs of
   * an old defect strayed outside the request, for one). It never uses one of the creator's
   * edits, even when work was done.
   */
  preexisting?: boolean;
  /**
   * The request could not be done as asked by this engine: the edited game would have told the creator something
   * false (a lose condition the rules do not have, a count the text quotes wrong), so nothing was published. It
   * never uses one of the creator's edits, even after work (revise/truth.ts in @gen/pipeline).
   *
   * Since 2026-12-14 the pipeline sets it on every ending that is not "published": only a published new version
   * uses one of a game's three edits (the round lead's reading of the owner's rule). The older rule in the comments
   * above (an unproven or unchanged ending counts) is what the server still applies to an output without this flag.
   */
  uncounted?: boolean;
  /**
   * How the revision went, for operators (the server stores it with the job's build record, never in public
   * files): the reading of the request, the path taken, what differed, what strayed. Not for the creator.
   */
  record?: BuildRecord;
  cost: JobCost;
  /** How the revision went, for logs and evals. */
  stats?: {
    ms: number;
    /** Model calls that rewrote sections. Zero for a balance-only revision. */
    editCalls: number;
    /** The repair ladder's path for the changed game (stages/repair.ts LadderPath). */
    ladder?: string;
    /** Slots whose art was chosen anew; every other slot keeps the art it had. */
    newSlots?: number;
  };
}

/**
 * Revise a game: read the request against the current game, rewrite only the sections it
 * touches, compile, verify with playtests, repair, resolve art for new slots. Never throws
 * for a request it cannot honour: that is an outcome. Throws only when something breaks.
 */
export type RunRevision = (input: RevisionInput, host: PipelineHost) => Promise<RevisionOutput>;
