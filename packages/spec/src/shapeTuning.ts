import type { BuildKind } from "./shape";

export type ShapeDifficulty = "relaxed" | "standard" | "tough";
type ByDifficulty = Record<ShapeDifficulty, number>;

export const SHAPE_REACH = { pad: 1.7, place: 3, person: 3, intel: 3 } as const;

export const ENDING_WHY_MAX = 3;

export const HEIST = {
  minWayGap: 9,
  minTargetGap: 8,
  guardsAwayPerIntel: 0.2,
  guardsAwayMost: 0.6,
  alarmSquad: { relaxed: 1, standard: 2, tough: 3 } as ByDifficulty,
  alarmDistance: 8,
  askNear: 1.4,
  askAgain: 3,
} as const;

export const CLOCK_PLAN = {
  parts: 10,
  daysToProve: 2,
  walkSpeed: 3.4,
  saveMargin: 1.35,
  actSeconds: 8,
  dayMargin: 1.6,
  warnSeconds: 30,
  quickGap: 3,
  areaSeconds: 14,
  openTimes: 5,
  openWarnSeconds: 120,
  missionSeconds: 210,
} as const;

export const CASE = {
  minOnCulprit: 2,
} as const;

export const HOLD = {
  heartHp: { relaxed: 460, standard: 360, tough: 320 } as ByDifficulty,
  heartMend: { relaxed: 0.25, standard: 0.16, tough: 0.1 } as ByDifficulty,
  start: { relaxed: 18, standard: 14, tough: 12 } as ByDifficulty,
  perKill: 1,
  perHeavy: 3,
  perRound: { relaxed: 7, standard: 5, tough: 4 } as ByDifficulty,
  perRoundGrowth: 1,
  size: { relaxed: 4, standard: 5, tough: 6 } as ByDifficulty,
  growth: { relaxed: 1.4, standard: 2, tough: 2.4 } as ByDifficulty,
  most: 16,
  alive: 11,
  spawnGap: 0.9,
  hitGap: 1.1,
  hitReach: 0.45,
  hitShare: { relaxed: 0.8, standard: 1.1, tough: 1.15 } as ByDifficulty,
  notice: 3.4,
  reachUp: 1.6,
  firstCalm: 1.5,
  repair: 0.6,
  spawnFar: 11,
  spawnClear: 4,
  stuckAfter: 2.5,
  meet: 12,
  padGap: 2.6,
  pads: { min: 5, max: 9 },
  giveUp: 110,
  attackAbout: 45,
  trapWear: 3,
  swarm: 1.4,
  heavy: 0.65,
} as const;

export const BUILD_COST: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 4, 2: 6, 3: 9, 4: 13, 5: 18 };

export interface BuildTuning {
  hp: number;
  range: number;
  every: number;
  power: number;
  w: number;
  h: number;
}

export const BUILD_TUNING: Record<BuildKind, BuildTuning> = {
  wall: { hp: 170, range: 2, every: 0, power: 0, w: 1.4, h: 1.4 },
  turret: { hp: 70, range: 7.5, every: 0.9, power: 9, w: 0.9, h: 1 },
  trap: { hp: 90, range: 1.7, every: 0.7, power: 8, w: 1.4, h: 0.3 },
  lamp: { hp: 60, range: 4.5, every: 0.3, power: 0, w: 0.7, h: 1.2 },
  mender: { hp: 60, range: 9, every: 1, power: 3, w: 0.8, h: 1 },
  lure: { hp: 130, range: 6.5, every: 0, power: 0, w: 0.9, h: 1.1 },
  source: { hp: 60, range: 0, every: 0, power: 3, w: 0.9, h: 0.9 },
};

export const COST_PAYS_MORE = 0.12;

export const BUILD_LOOK: Record<string, string> = {
  build_pad: "build_pad",
  build_wall: "breakable",
  build_turret: "build_turret",
  build_trap: "spikes",
  build_lamp: "torch",
  build_mender: "altar",
  build_lure: "campfire",
  build_source: "chest",
};
