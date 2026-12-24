/**
 * Saved data of the mission system (g.d.ow.missions). Plain JSON: timers, counters,
 * tagged entity ids and the offer and failure state all live here, so a loaded game
 * continues exactly like the original run.
 */
import type { Quest, QuestStage } from "@gen/spec";
import type { Game } from "../../game";
import { owData } from "../systems";

/** Bump when MissionData changes shape, and add a step to `migrate`. */
export const MISSIONS_VERSION = 1;

/** What a stage needs to be retried: where it began and the counters it keeps. */
export interface StageData {
  quest: string;
  stage: number;
  /** Where the player stood when the stage began, and the vehicle they were in ("" on foot). */
  start: { area: string; x: number; y: number; vehicle: string };
  /** Seconds played in this stage, and the timer's length (-1 without a timer). */
  t: number;
  limit: number;
  /** Core respawn count when the stage began: a respawn during a timed or escort stage fails it. */
  respawns: number;
  /** Begin actions still to run (they wait until the player is in the area they spawn into). */
  pending: boolean;
  /** Area the begin actions ran in and how many of their entities were live at the last tick there. */
  spawnArea: string;
  live: number;
  /** Counters by objective: gathered, crafted, placed, destroyed, checkpoint, phase... */
  c: Record<string, number>;
  /** Survival counters when the stage began (gathered items by id). */
  inv: Record<string, number>;
  /** Race checkpoints along the roads, in order. */
  gates: { x: number; y: number }[];
  /** Escort or chase helper: start of the escort and seconds outside the mission vehicle. */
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
  /** Quest id of the active mission ("" none). At most one runs at a time. */
  active: string;
  /** Quest id on the offer card while mode is "offer". */
  offer: string;
  /** The failed stage while mode is "failed". */
  failed: { quest: string; why: string } | null;
  /** Per quest whose current stage began in this open world. */
  stages: Record<string, StageData>;
  /** Times each mission was passed. */
  passed: Record<string, number>;
  /** A giver the player talked to whose dialogue must end before the offer card opens. */
  waiting: { npc: string; dialogue: string } | null;
  /** Givers whose offer was declined; cleared when the player walks away from them. */
  declined: string[];
  /** Places (`at` missions) the player is standing at, so walking past opens the card once. */
  near: string[];
  /** Entity id of a vehicle just delivered by a steal or drive stage, moved off any door once the player is out (0 none). */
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

/** The live stage record of a quest's current stage, if it began in this open world. */
export function stageOf(g: Game, quest: string): StageData | undefined {
  const q = g.d.quests.find((x) => x.id === quest);
  const s = missions(g).stages[quest];
  return s && q && s.stage === q.stage && q.state === "active" ? s : undefined;
}
