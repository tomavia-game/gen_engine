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
import type { PipelineHost } from "./pipeline";
import type { VerifyReport } from "./verify";

/** Limits of revising, shared by the server and the web app. */
export const REVISION_LIMITS = {
  /** Revisions that may be published per game. Only a published revision counts. */
  perGame: 3,
  /** Longest revision request, in characters. */
  promptChars: 400,
  /** Requests per game per day, counted whatever their outcome, so failed attempts cannot be repeated without end. */
  attemptsPerDay: 8,
  /** Lines of "what changed" kept per history entry, and their length. */
  changeLines: 8,
  changeChars: 200,
} as const;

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
 *   refused      the request breaks the content limits; nothing was tried
 *   unsupported  the request asks for something the engine cannot do; nothing was tried
 *   unchanged    the request changed nothing in the game (it already is that way)
 *   unproven     the changed game could not be proved playable; the current version stays
 *   failed       something went wrong on our side; the current version stays
 * Only "published" uses up one of the game's revisions.
 */
export type RevisionOutcome = "published" | "refused" | "unsupported" | "unchanged" | "unproven" | "failed";

/** Body of POST /api/games/:id/revise. */
export interface ReviseGameRequest {
  editToken: string;
  /** What to change, in the creator's words (at most REVISION_LIMITS.promptChars). Checked like a prompt. */
  prompt: string;
}

/** One published revision, as the creator's history shows it. */
export interface RevisionEntry {
  /** 1 for the first revision of the game. */
  n: number;
  /** When it was published (ms since the epoch). */
  at: number;
  /** The creator's request. */
  prompt: string;
  /** The version of the game it made (GameRecord.version after it). */
  version: number;
  /** What changed, in plain words. */
  changes: string[];
  areas?: RevisionArea[];
}

/**
 * The revisions of a game. On GameRecord.revisions, returned only to the holder of the
 * edit token: players who are not the creator see none of it.
 */
export interface RevisionInfo {
  /** Published revisions so far. */
  used: number;
  /** REVISION_LIMITS.perGame at the time of the answer. */
  limit: number;
  /** Published revisions, oldest first. */
  history: RevisionEntry[];
  /** The job of a revision that is running now, if any; poll GET /api/jobs/:id. */
  activeJobId?: string;
}

/** On Job.revision: this job revises an existing game instead of making a new one. */
export interface JobRevision {
  gameId: string;
  /** Which revision of the game this would be (1 to REVISION_LIMITS.perGame). */
  n: number;
  /** Set when the job has ended. */
  outcome?: RevisionOutcome;
  /** Once published: what changed, in plain words (the same lines as the history entry). */
  changes?: string[];
  /** Once published: the version it made. */
  version?: number;
  /** When the outcome is not "published": what the creator could ask for instead, in plain words. */
  suggestions?: string[];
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
