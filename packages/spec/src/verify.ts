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
  checklist: { id: string; pass: boolean; note: string }[];
  /** Wall-clock milliseconds spent verifying. */
  ms: number;
  /** What the chosen difficulty's human profile found (human.ts). Absent when the human stage did not run. */
  human?: import("./human").HumanReport;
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
}

/** Static checks plus code-first fixes. Returns the possibly-fixed spec. */
export type StaticCheck = (spec: GameSpec) => { spec: GameSpec; issues: Issue[] };

export type Verify = (spec: GameSpec, options?: VerifyOptions) => Promise<{ spec: GameSpec; report: VerifyReport }>;
