import type { Quest, QuestStage } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

export const MISSIONS_VERSION = 1;

export interface StageData {
  quest: string;
  stage: number;
  start: { area: string; x: number; y: number; vehicle: string };
  t: number;
  limit: number;
  respawns: number;
  pending: boolean;
  spawnArea: string;
  live: number;
  c: Record<string, number>;
  inv: Record<string, number>;
  gates: { x: number; y: number }[];
  escort: { x: number; y: number } | null;
  outT: number;
  ahead?: PostedFoes[];
}

export interface PostedFoes {
  stage: number;
  ref: string;
  at: string;
  n: number;
  ids: number[];
  down: number;
}

export interface MissionData {
  v: number;
  active: string;
  offer: string;
  failed: { quest: string; why: string } | null;
  stages: Record<string, StageData>;
  passed: Record<string, number>;
  waiting: { npc: string; dialogue: string } | null;
  declined: string[];
  near: string[];
  park?: number;
}

export function missions(g: Game): MissionData {
  const d = owData<MissionData>(g, "missions", fresh);
  if (d.v !== MISSIONS_VERSION) migrate(d);
  return d;
}

function fresh(): MissionData {
  return { v: MISSIONS_VERSION, active: "", offer: "", failed: null, stages: {}, passed: {}, waiting: null, declined: [], near: [] };
}

function migrate(d: MissionData): void {
  if (d.v > MISSIONS_VERSION) throw new Error(`sim: mission save version ${d.v} is newer than this engine (${MISSIONS_VERSION})`);
  const f = fresh() as unknown as Record<string, unknown>;
  const cur = d as unknown as Record<string, unknown>;
  for (const k in f) if (cur[k] === undefined) cur[k] = f[k];
  d.v = MISSIONS_VERSION;
}

export function questDef(g: Game, id: string): Quest | undefined {
  return g.spec.quests.find((q) => q.id === id);
}

export function stageDef(g: Game, id: string, stage: number): QuestStage | undefined {
  return questDef(g, id)?.stages[stage];
}

export function stageOf(g: Game, quest: string): StageData | undefined {
  const q = g.d.quests.find((x) => x.id === quest);
  const s = missions(g).stages[quest];
  return s && q && s.stage === q.stage && q.state === "active" ? s : undefined;
}
