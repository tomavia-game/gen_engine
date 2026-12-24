import type { Calibration } from "./telemetry";
import type { ObjectiveType } from "./vocab";

export type Difficulty = "relaxed" | "standard" | "tough";
export type HumanProfileId = "newcomer" | "average" | "practised";

export const PROFILE_FOR: Record<Difficulty, HumanProfileId> = { relaxed: "newcomer", standard: "average", tough: "practised" };

export const TEST_PLAYER: Record<HumanProfileId, string> = {
  newcomer: "test player (beginner skill)",
  average: "test player (average skill)",
  practised: "test player (practised skill)",
};
export const TEST_PLAYER_NOTE = "a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries";

export type Learned = readonly [first: number, learned: number];

export interface HumanProfile {
  id: HumanProfileId;
  reaction: number;
  unfamiliarExtra: number;
  notice: Learned;
  learnExposures: number;
  dodgeSkill: Learned;
  pressGap: number;
  attackUptime: number;
  moveLatency: number;
  timingSd: number;
  wrongPress: Learned;
  practiceUses: number;
  warmupMinutes: number;
  lapsePerMinute: number;
  lapseSeconds: number;
  panicAt: number;
  panicMul: number;
  readWordsPerSecond: number;
  readOrient: number;
  detour: number;
  wrongWay: number;
  wrongWaySeconds: number;
  bossTries: number;
  stuckMinutes: number;
  timeFactor: number;
}

export interface HumanPass {
  tries: readonly [number, number];
  seconds: readonly [number, number];
  winShare: number;
  trivialHpLost: number;
  firstTry: readonly [number, number];
  firstLoss: number;
  regionFalls: number;
}

export type HumanVerdict = "ok" | "hard" | "trivial" | "unproven";

export interface HumanBossResult {
  ref: string;
  tries: number;
  wonShare: number;
  firstTryShare: number;
  seconds: number;
  hpLostPct: number;
  verdict: HumanVerdict;
  eased?: boolean;
  judged?: number;
  addsShare?: number;
  from?: "run" | "injected";
}

export interface HumanRegionResult {
  id: string;
  falls: number;
  verdict: HumanVerdict;
  hazards?: { spikes?: number; pits?: number; traps?: number };
}

export interface HumanReport {
  version: 1;
  difficulty: Difficulty;
  profile: HumanProfileId;
  seeds: number;
  bosses: HumanBossResult[];
  regions: HumanRegionResult[];
  stages: Record<string, number>;
  tightJumps: number;
  minutes: number;
  verdict: HumanVerdict;
  line: string;
  ms: number;
}

export type PaceKind = "go" | "talk" | "use" | "collect" | "defeat" | "boss" | "drive" | "craft" | "build";
export const PACE_KINDS: readonly PaceKind[] = ["go", "talk", "use", "collect", "defeat", "boss", "drive", "craft", "build"];

const PACE_OF: Record<ObjectiveType, PaceKind> = {
  reach: "go",
  defeat: "defeat",
  collect: "collect",
  talk: "talk",
  deliver: "go",
  activate: "use",
  survive: "defeat",
  choice: "talk",
  defend: "defeat",
  clear: "defeat",
  escape: "drive",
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
  job: "drive",
  buy: "use",
};

export function paceKind(objectiveType: string, o: { boss?: boolean } = {}): PaceKind {
  const k = (PACE_OF as Record<string, PaceKind | undefined>)[objectiveType] ?? "go";
  return k === "defeat" && o.boss && objectiveType === "defeat" ? "boss" : k;
}

export interface HumanOptions {
  off?: boolean;
  calibration?: Calibration;
  budgetMs?: number;
  clockMs?: number;
  fightSeconds?: number;
  open?: boolean;
  seeds?: number;
}
