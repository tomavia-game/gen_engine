/**
 * The human model's contract (feedback round, stream G; docs/feedback/streams/g-difficulty.md).
 *
 * Verification proves a game with a player who behaves like a person of the level the creator chose:
 * `relaxed` is proven with a newcomer, `standard` with an average player, `tough` with a practised one.
 * This file holds the shapes; the numbers are `HUMAN` and `HUMAN_PASS` in tuning.ts; the behaviour is
 * in `@gen/verify` (`src/dynamic/human/`). Everything here is optional on the things that carry it: a
 * game, report or bundle without it behaves exactly as before.
 */
import type { Calibration } from "./telemetry";
import type { ObjectiveType } from "./vocab";

export type Difficulty = "relaxed" | "standard" | "tough";
export type HumanProfileId = "newcomer" | "average" | "practised";

/** Which profile proves which difficulty. */
export const PROFILE_FOR: Record<Difficulty, HumanProfileId> = { relaxed: "newcomer", standard: "average", tough: "practised" };

/**
 * How the creator's playtest line names the test player of each profile, and the one explanation of what it is.
 * The line is about a simulated test player, never a claim about people: every sentence that names one (the engine's
 * own line in @gen/verify, and any stand-in that imitates it) takes the words from here, so they cannot drift.
 * Used as `our ${TEST_PLAYER[id]}`; TEST_PLAYER_NOTE once per line, after the first mention.
 */
export const TEST_PLAYER: Record<HumanProfileId, string> = {
  newcomer: "test player (beginner skill)",
  average: "test player (average skill)",
  practised: "test player (practised skill)",
};
/** What a test player is, said once in a line: a person may do better or worse. */
export const TEST_PLAYER_NOTE = "a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries";

/** A pair that goes from the value at first sight (or first use) to the value once learned. */
export type Learned = readonly [first: number, learned: number];

/** How one kind of player perceives, presses, learns and gives up. Seconds unless said otherwise. */
export interface HumanProfile {
  id: HumanProfileId;
  /* Seeing */
  /** From a warning they know appearing to starting to act on it (a choice between a few responses). */
  reaction: number;
  /** Added while the warning is new to them: working out what it means. */
  unfamiliarExtra: number;
  /** Chance a warning is acted on at all. */
  notice: Learned;
  /** Sightings of one kind of warning for familiarity to reach about two thirds. Carries across attempts at a boss. */
  learnExposures: number;
  /** Chance the way out they pick is the best one on offer, not merely a plausible one. */
  dodgeSkill: Learned;
  /* Hands */
  /** Between attack presses in a fight. */
  pressGap: number;
  /** Share of chances to attack that are taken (the rest is hesitation and watching). */
  attackUptime: number;
  /** To start moving or to reverse direction once they have decided to. */
  moveLatency: number;
  /** Standard deviation of when a press lands against when it was meant (jumps, dodges, attacks). */
  timingSd: number;
  /** Chance a press is the wrong button or does not happen, by use of that action. */
  wrongPress: Learned;
  /** Uses of an action for its wrong-press rate to fall halfway to the learned value. */
  practiceUses: number;
  /** Minutes of play for the controls as a whole to settle; timing is worse before. */
  warmupMinutes: number;
  /** Lapses of attention per minute, and how long one lasts. */
  lapsePerMinute: number;
  lapseSeconds: number;
  /** Health share under which they panic, and the factor on timing error and wrong presses while they do. */
  panicAt: number;
  panicMul: number;
  /* Head */
  /** Reading a new instruction or a line of dialogue: words per second after a moment to notice it. */
  readWordsPerSecond: number;
  readOrient: number;
  /** Travel time to a place not seen before, against the shortest way (looking around, hesitating). */
  detour: number;
  /** Chance to set off the wrong way first in a place not seen before, and for how long. */
  wrongWay: number;
  wrongWaySeconds: number;
  /* Patience */
  /** Attempts at one boss before they stop playing. */
  bossTries: number;
  /** Minutes without progress on one step before they stop. */
  stuckMinutes: number;
  /** The whole game may take this many times its stated length. */
  timeFactor: number;
}

/** When a fight is right for a difficulty, measured with that difficulty's profile over several seeds. */
export interface HumanPass {
  /** The usual number of tries to win (the median over seeds) must fall in this range. */
  tries: readonly [number, number];
  /** Seconds of the winning attempt. */
  seconds: readonly [number, number];
  /** At least this share of seeds wins inside the profile's patience. */
  winShare: number;
  /** Trivial: every seed wins at the first try losing less than this share of health (percent). */
  trivialHpLost: number;
  /**
   * Share of seeds that should win at the very first try. Inside the window above a fight can still lean easy
   * or hard; balance keeps steering toward this range so that a tough game is plainly harder than a balanced
   * one and a relaxed one is usually won at once. Missing it is not a failure, only a direction.
   */
  firstTry: readonly [number, number];
  /** Share of health (percent) the first attempt should cost, which balance steers the boss's damage toward. */
  firstLoss: number;
  /** A region outside a boss fight may cost the profile at most this many falls on average. */
  regionFalls: number;
}

export type HumanVerdict = "ok" | "hard" | "trivial" | "unproven";

export interface HumanBossResult {
  ref: string;
  /** Median over seeds of the attempt that won; the patience plus one when most seeds never won. */
  tries: number;
  /** Share of seeds that won inside the patience, and at the first try. */
  wonShare: number;
  firstTryShare: number;
  /** Median seconds and health lost (percent) of the winning attempts. */
  seconds: number;
  hpLostPct: number;
  verdict: HumanVerdict;
  /**
   * True when balance made this fight easier than it was written because the difficulty's profile could not
   * beat it as written. The creator is told (the report's line): a game asked to be tough that had to be eased
   * should not pass silently for the game that was asked for.
   */
  eased?: boolean;
  /** Seeds whose chain of attempts ran to its end and was judged; fewer than the seeds asked for when the budget cut some. Absent in older reports. */
  judged?: number;
  /** Share (0 to 1) of the damage taken in those fights that the boss's summons and the arena's other enemies dealt. */
  addsShare?: number;
  /** "injected": the main playthrough never met this boss; it was fought from a situation verify set up (human.boss_unmet). */
  from?: "run" | "injected";
}

export interface HumanRegionResult {
  id: string;
  /** Falls there per playthrough, averaged over seeds. */
  falls: number;
  verdict: HumanVerdict;
  hazards?: { spikes?: number; pits?: number; traps?: number };
}

/** What the difficulty's profile found in one game. Small on purpose: it is stored with the game and charted. */
export interface HumanReport {
  version: 1;
  difficulty: Difficulty;
  profile: HumanProfileId;
  /** Seeds each fight was measured on. */
  seeds: number;
  bosses: HumanBossResult[];
  regions: HumanRegionResult[];
  /** Seconds the profile needs per quest stage, keyed "questId:stageIndex" (for comparing with real play). */
  stages: Record<string, number>;
  /** Jumps on the way that the profile misses too often. */
  tightJumps: number;
  /** Minutes the profile needs for the whole game. */
  minutes: number;
  verdict: HumanVerdict;
  /** One plain sentence for the creator: what the playtests found for this difficulty. */
  line: string;
  /** Wall-clock milliseconds the human runs took. */
  ms: number;
}

/** Kinds of step whose pace is compared between people and the profile. */
export type PaceKind = "go" | "talk" | "use" | "collect" | "defeat" | "boss" | "drive" | "craft" | "build";
export const PACE_KINDS: readonly PaceKind[] = ["go", "talk", "use", "collect", "defeat", "boss", "drive", "craft", "build"];

/**
 * The kind of step each quest objective is, for comparing people's pace with the profile's (the
 * telemetry export and the calibration reader both key on it). Typed against every objective id, so
 * a new objective cannot be added without choosing its kind.
 *
 * go: travelling on foot to a place; talk: reading and answering; use: working objects in place;
 * collect: picking things up; defeat: fighting foes; boss: a boss fight (a `defeat` whose ref is a
 * boss); drive: travelling or pursuing in a vehicle; craft and build: the survival loop.
 */
const PACE_OF: Record<ObjectiveType, PaceKind> = {
  reach: "go",
  defeat: "defeat",
  collect: "collect",
  talk: "talk",
  deliver: "go", // carrying the items to someone: the walk is the step
  activate: "use",
  survive: "defeat",
  choice: "talk",
  defend: "defeat",
  clear: "defeat",
  escape: "drive", // losing the wanted level is mostly done at the wheel
  chase: "drive",
  race: "drive",
  escort: "go",
  steal: "drive",
  destroy: "defeat",
  gather: "collect",
  craft: "craft",
  build: "build",
  drive: "drive",
  tail: "drive",
  discover: "go",
  tame: "use",
  job: "drive", // fares and deliveries are driven
  buy: "use",
};

/** The kind of step an objective is; `boss` when a `defeat` targets a boss. Unknown types count as travel. */
export function paceKind(objectiveType: string, o: { boss?: boolean } = {}): PaceKind {
  const k = (PACE_OF as Record<string, PaceKind | undefined>)[objectiveType] ?? "go";
  return k === "defeat" && o.boss && objectiveType === "defeat" ? "boss" : k;
}

/** Options of the human stage of verification. */
export interface HumanOptions {
  /** Skip the human stage (the cheap proofs still run). */
  off?: boolean;
  /**
   * Calibration from real play: stream H's `telemetry/calibration.json` (`Calibration` in telemetry.ts), as
   * parsed by `parseCalibration`. Optional: without it, or with nothing usable in it, the researched profiles
   * are used as they are. `@gen/verify` (`dynamic/human/calibrate.ts`) reads it; rows with few samples or a
   * confidence other than "ok" are ignored and every adjustment is clamped (HUMAN_CALIBRATION in tuning.ts).
   */
  calibration?: Calibration;
  /** Wall-clock budget for the stage in milliseconds (default HUMAN_BUDGET_MS). What is measured is bounded by `fightSeconds`; the clock only stops a run on a machine several times slower than expected. */
  budgetMs?: number;
  /**
   * The most wall-clock milliseconds the stage may take, when the caller knows (the time left on a job's
   * deadline). The stage never judges by the clock: what it cuts is reported as unproven. Default: the outer limit.
   */
  clockMs?: number;
  /**
   * Simulated seconds of boss fighting the stage may spend on steering, all bosses together. Default: grows with the
   * bosses fought, max(HUMAN_FIGHT_SECONDS, bosses x HUMAN_BOSS_SECONDS) capped at HUMAN_FIGHT_CAP. A value given
   * here is used as it is.
   */
  fightSeconds?: number;
  /**
   * Open worlds: `false` skips the human pass after the mission playtests (the mid-skill bot then balances the
   * bosses, as before the pass existed). Regional games are not affected.
   */
  open?: boolean;
  /** Bot seeds per fight (default HUMAN_SEEDS). */
  seeds?: number;
}
