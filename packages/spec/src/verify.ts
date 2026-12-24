/**
 * Verification contract. @gen/verify produces these; @gen/pipeline consumes
 * them to decide whether to ship, auto-fix, or ask a model for a repair patch.
 */
import type { GameSpec } from "./spec";

export type Severity = "error" | "warn" | "info";

export interface Issue {
  /** Stable machine code, e.g. "ref.missing", "quest.unreachable", "boss.unfair_tell", "softlock". */
  code: string;
  severity: Severity;
  /** Path into the spec, e.g. "regions[1].beats[3]" or "dialogues[0].nodes[4].next". */
  path: string;
  /** What is wrong, in one sentence a model can act on. */
  message: string;
  /** A concrete suggestion for the repair prompt. */
  hint?: string;
  /** True when code already fixed it (the fixed spec is returned alongside). */
  fixed?: boolean;
}

export interface PlaytestResult {
  seed: number;
  skill: "low" | "mid" | "high";
  outcome: "won" | "lost" | "softlock" | "timeout" | "error";
  /** Simulated seconds played. */
  seconds: number;
  deaths: number;
  kills: number;
  damageTaken: number;
  questsDone: string[];
  regionsVisited: string[];
  /** Where and on what the bot gave up, when it did. */
  stuck?: { area: string; x: number; y: number; objective: string; note: string };
  bossFights: Record<string, { won: boolean; seconds: number; hpLostPct: number; attempts: number }>;
  error?: string;
  /**
   * Set on a run that did not start at the beginning: "boss" is a replay from the situation at the first boss
   * fight (the confirming run after balance). Absent on a whole playthrough. A partial run that is won shows the
   * fights can be won with the final numbers, not that the game was played through.
   */
  from?: "boss";
  /** #220: the run world played (runs.ts), on a game with meta.runs; absent for run 0's world. */
  run?: number;
  /** The human profile at the controls, when the run was played as a person of the chosen difficulty (human.ts). */
  profile?: import("./human").HumanProfileId;
}

export interface VerifyReport {
  /** True when there are no errors and at least one playtest reached the win state. */
  ok: boolean;
  issues: Issue[];
  playtests: PlaytestResult[];
  /** Balance multipliers found by auto-balance; passed to the sim as SimOptions.balance. */
  balance: Record<string, number>;
  checklist: { id: string; pass: boolean; note: string; unchecked?: true }[];
  /** Wall-clock milliseconds spent verifying. */
  ms: number;
  /** What the chosen difficulty's human profile found (human.ts). Absent when the human stage did not run. */
  human?: import("./human").HumanReport;
  /**
   * Only with VerifyOptions.keep: the balance keys whose stored value the game kept (sorted). Absent otherwise.
   */
  kept?: string[];
  /**
   * Only with VerifyOptions.keep: every balance key whose value differs from the stored one (a key absent on
   * either side is 1), with one plain sentence a creator can read on why. Absent otherwise.
   */
  retuned?: Retune[];
  crashes?: EngineCrash[];
}

export interface EngineCrash {
  stage: string;
  seed?: number;
  message: string;
  frames: string[];
}

/** One balance key a verification with VerifyOptions.keep did not keep. */
export interface Retune {
  key: string;
  /** The stored value (1 when the stored balance had no such key). */
  before: number;
  /** The value verification settled on (1 when the key is gone). */
  after: number;
  /** One plain sentence for the creator, e.g. "The average player could not beat Harvest Stag at the stored numbers: 1 of 3 tries won." */
  why: string;
}

/**
 * A stored game's balance to keep (a revision of a published game). Every stored multiplier is the starting
 * point: the main playtest runs with it, and a key is kept while the game passes with it (the mid-skill bot wins,
 * no region asks for its enemy to be eased, and the difficulty's player does not find its boss too hard; a boss
 * that is easy, or that could not be judged in time, is kept too). Only what fails is tuned, from the stored
 * numbers. Refs the edit touched are tuned afresh from 1, as without this option. Regional games; an open world
 * is tuned in full as before and every changed key is listed in VerifyReport.retuned.
 */
export interface KeepBalance {
  /** The stored multipliers (GameBundle.balance without the creator's `bias.*` keys, which verify never sets). */
  balance: Record<string, number>;
  /**
   * Boss, enemy and region ids the edit changed. A key `<ref>.<stat>` of one of them starts from 1; a region
   * counts for its enemies and its boss.
   */
  touched?: string[];
}

export interface VerifyOptions {
  seeds?: number[];
  /** Cap on simulated seconds per playtest. */
  maxSeconds?: number;
  /** Skip playtests; static checks only. */
  staticOnly?: boolean;
  /** Skip auto-balance. */
  noBalance?: boolean;
  /**
   * Open worlds: when the finale, played on from the end of the mission before, gets stuck on the way (before
   * it began or on the way to its fight), play it again from its planned start at home. Position is not
   * progression: a person can always travel back. Used by the pipeline's last repair rung only.
   */
  finaleFromHome?: boolean;
  /**
   * Conditions a stored game already had, as `code|path` keys of its own static report: an error with one of these
   * keys is reported as a warning, so the playtests still run and decide. For re-verifying a published game on a
   * build whose checks are newer than the game (a stored game is never refused for a condition it already had).
   */
  known?: string[];
  /** The human stage: calibration from real play, its budget, or off (human.ts). */
  human?: import("./human").HumanOptions;
  /** A revision: keep this stored balance where the game still passes with it (KeepBalance). Absent: tune from 1. */
  keep?: KeepBalance;
}

/** Static checks plus code-first fixes. Returns the possibly-fixed spec. */
export type StaticCheck = (spec: GameSpec) => { spec: GameSpec; issues: Issue[] };

export type Verify = (spec: GameSpec, options?: VerifyOptions) => Promise<{ spec: GameSpec; report: VerifyReport }>;
