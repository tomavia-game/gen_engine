import type { SimState } from "@gen/spec";
import type { FeelData } from "./handling/data";
import type { FlatData } from "./handling/flat";

export interface WeaponSlot {
  id: string;
  kind: string;
  cd: number;
  cdMax: number;
  buf: number;
  combo: number;
  comboT: number;
  charge: number;
  charging: boolean;
  out: number;
  pulseT: number;
  orbs: number[];
}

export interface Swing {
  slot: number;
  t: number;
  dur: number;
  dir: number;
  combo: number;
  final: boolean;
  shape: "cone" | "line" | "circle";
  reach: number;
  w: number;
  dmg: number;
  kb: number;
  element: string;
  hits: number[];
  weapon: string;
}

export interface PlayerData {
  coyote: number;
  jumpBuf: number;
  dashBuf: number;
  interactBuf: number;
  jumping: boolean;
  cut: boolean;
  airJumps: number;
  airDash: number;
  dashT: number;
  dashDirX: number;
  dashDirY: number;
  dashCd: number;
  dashCdMax: number;
  wallT: number;
  wallDir: number;
  wallLock: number;
  pound: number;
  poundT: number;
  climbing: boolean;
  hurtLock: number;
  blockT: number;
  inWater: boolean;
  safeX: number;
  safeY: number;
  safeT: number;
  aimDir: number;
  swing: Swing | null;
  lungeT: number;
  regenAcc: number;
  godMode: boolean;
  sprinting: boolean;
  moved: boolean;
  groundT: number;
  lastHp: number;
  powerBuf?: number;
}

export interface AreaMemory {
  gone: string[];
  objs: Record<string, Record<string, unknown>>;
  tiles: Record<string, number>;
  visited: boolean;
  woke?: string[];
}

export interface QuestData {
  id: string;
  state: "inactive" | "active" | "done";
  stage: number;
  progress: number;
  timer: number;
  base: number;
  got?: Record<number, number>;
  assault?: number;
}

export interface GameData {
  v: 1;
  seed: number;
  rng: number;
  nextId: number;
  prevButtons: number;
  state: SimState;
  pl: PlayerData;
  slots: WeaponSlot[];
  hitstop: number;
  slowT: number;
  slowScale: number;
  playTime: number;
  still?: number;
  areas: Record<string, AreaMemory>;
  checkpoint: { area: string; x: number; y: number };
  sealed: string[];
  roomsCleared?: string[];
  bossId: number;
  bossDoneT: number;
  hints: string[];
  seenEnemy: boolean;
  seenInteract: boolean;
  quests: QuestData[];
  rulesFired: string[];
  ruleTimers: Record<string, number>;
  dialogue: { id: string; node: string; npc?: string; at?: Record<string, number>; then?: string; refused?: boolean } | null;
  introLine: number;
  drafts: number;
  modeAfter: string;
  transition: { area: string; anchor: string; t: number; x: number; y: number } | null;
  wave: { n: number; of: number; t: number; seconds: number; spawned: number[]; active: boolean; region: string; by?: Record<number, number[]> } | null;
  buffs: Record<string, number>;
  deadT: number;
  endText: string;
  pendingEnd?: { result: "won" | "lost"; text: string; tick: number };
  hpBelowFired: Record<string, boolean>;
  varReached: Record<string, boolean>;
  warned: string[];
  bossesDown: string[];
  regionsSeen: string[];
  landmarksSeen: string[];
  killsBy: Record<string, number>;
  used: Record<string, number>;
  talked: string[];
  delivered: Record<string, number>;
  gained?: Record<string, number>;
  wavesCleared: number;
  exitGuard: boolean;
  exitRide?: string;
  guideDirty?: boolean;
  guideT?: number;
  nag?: { key: string; best: number; t: number };
  hintQ?: string[];
  hintT?: number;
  ow?: Record<string, unknown>;
  mx?: Record<string, unknown>;
  fl?: FeelData;
  f2?: FlatData;
}
