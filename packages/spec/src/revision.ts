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
 * `notDone`: the "Not done: <part of the request>: <reason>." lines, one per part of the request the built change
 * does not answer (pipeline revise/asked.ts); they come first in the list.
 */
export const REVISION_NEVER_CUT = {
  alreadyNamed: 3, missing: 3, truth: 3, retuned: 3, balance: 4, keptStrength: 1, settles: 5, notRebuilt: 1, review: 1, map: 1, notDone: 3,
} as const;
const NEVER_CUT_MAX = Object.values(REVISION_NEVER_CUT).reduce((a, b) => a + b, 0);

/** Limits of revising, shared by the server and the web app. */
export const REVISION_LIMITS = {
  /**
   * Published edits per game. The one rule (the round lead's reading of the owner's "max 3 edit
   * prompts per game", 2026-12-14, replacing design-review-1 ruling 17): only a revision that ends
   * "published" uses one of these. Every other ending (refused, unsupported, unchanged, unproven,
   * failed, superseded) gives its edit back, whatever RevisionOutput.worked, .preexisting or
   * .uncounted say. A request turned away in the route never takes one. The edit is taken in the
   * route when the job is created (atomic counters, not the game record, code-review-1 Major 3
   * and 5) and given back once when the job ends any other way; JobRevision.counted says which.
   * Attempts are bounded separately by `jobsPerGame` and `attemptsPerDay`.
   */
  perGame: 3,
  /**
   * Revision jobs (attempts) that may ever start for one game, published or not. Then the route
   * refuses with `revision_broken`; GET reports them as RevisionInfo.attempts / attemptLimit so the
   * page never offers an attempt the server will refuse.
   */
  jobsPerGame: 9,
  /** Longest revision request, in characters. */
  promptChars: 400,
  /** Requests per game per day that reach the content check, counted whatever their outcome: the outer guard, so refunded attempts cannot be repeated without end. */
  attemptsPerDay: 8,
  /** Lines of "what changed" kept per history entry, and their length. */
  changeLines: 8,
  /**
   * Hard safety bound on a stored list, which the pipeline's output can never reach past: its never-folded lines
   * (at most the sum of REVISION_NEVER_CUT, 28) and one "And N more changes." line, or `changeLines` when they are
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
 * Only "published" uses one of the game's REVISION_LIMITS.perGame edits; every other outcome gives
 * it back (the round lead's rule of 2026-12-14, replacing design-review-1 ruling 17 and code review
 * 5 finding 1). The server applies it and writes the answer on the job as JobRevision.counted.
 */
export type RevisionOutcome = "published" | "refused" | "unsupported" | "unchanged" | "unproven" | "failed";

/** The outcomes that use one of a game's edits: only "published" (the one rule, see REVISION_LIMITS.perGame). */
export const REVISION_COUNTED: readonly RevisionOutcome[] = ["published"];

/** Whether a revision that ended this way used one of the game's edits: only when it was published. */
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
  /** Edits used so far: published revisions only (see REVISION_COUNTED). */
  used: number;
  /** REVISION_LIMITS.perGame at the time of the answer. */
  limit: number;
  /**
   * Published edits, oldest first. Entries stored before 2026-12-14 may also hold attempts that
   * ended unproven or unchanged (their `outcome` says so); those did not use an edit under today's rule.
   */
  history: RevisionEntry[];
  /** The job of a revision that is running now, if any; poll GET /api/jobs/:id. */
  activeJobId?: string;
  /** Revision jobs started for this game so far, published or not (the server's attempt count). */
  attempts?: number;
  /** REVISION_LIMITS.jobsPerGame: no attempt starts once `attempts` reaches it, whatever edits are left. */
  attemptLimit?: number;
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
   * Set when the job has ended: whether it used one of the game's edits, true exactly when it was
   * published. Absent on jobs that ended before it existed: read revisionCounts(outcome) then.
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
   * Edit work was done before this outcome: rewrite calls or playtests ran. Kept for the record and
   * the evals; it does not decide the count (only "published" uses an edit, REVISION_LIMITS.perGame).
   */
  worked?: boolean;
  /**
   * The ending was caused by a fault the game had before the edit (the engine's own repairs of
   * an old defect strayed outside the request, for one). Kept for the record; it does not decide the
   * count (only "published" uses an edit).
   */
  preexisting?: boolean;
  /**
   * The request could not be done as asked by this engine: the edited game would have told the creator something
   * false (a lose condition the rules do not have, a count the text quotes wrong), so nothing was published
   * (revise/truth.ts in @gen/pipeline). The pipeline sets it on every ending that is not "published". Kept for
   * the record; the server does not need it: only a "published" ending uses one of a game's edits, whatever it says.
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
