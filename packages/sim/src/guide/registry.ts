import type { Objective, ObjectiveTarget } from "@gen/spec";
import type { QuestData } from "../data";
import type { Game } from "../game";
import type { GateSpec } from "../logic/gates";
import type { Plan, Planner, Spot } from "./plan";

export interface ObjectiveGuide {
  describe(p: Planner, o: Objective, q: QuestData | null): Plan | null;
  target?(p: Planner, o: Objective, q: QuestData | null, plan: Plan): ObjectiveTarget | null | undefined;
}

export const OBJECTIVE_GUIDES: Record<string, ObjectiveGuide> = {};

export type GateGuide = (p: Planner, gate: GateSpec, what: string) => Plan | null;
export const GATE_GUIDES: Record<string, GateGuide> = {};

export type ItemSource = (p: Planner, item: string, n: number) => Plan | null;
export const ITEM_SOURCES: ItemSource[] = [];

export type QuestStarter = (p: Planner, quest: string) => Plan | null;
export const QUEST_STARTERS: QuestStarter[] = [];

export type FlagGuide = (p: Planner, flag: string) => Plan | null | undefined;
export const FLAG_GUIDES: FlagGuide[] = [];

export type RouteGuide = (p: Planner, spot: Spot) => Plan | null | undefined;
export const ROUTE_GUIDES: RouteGuide[] = [];

export function registerObjectiveGuide(type: string, guide: ObjectiveGuide): void {
  OBJECTIVE_GUIDES[type] = guide;
}

export interface HowCtx {
  g: Game;
  o?: Objective;
  gate?: GateSpec;
  name: string;
  driving: boolean;
}

export type HowGuide = (h: HowCtx) => string;

export const HOW_GUIDES: Record<string, HowGuide> = {};

export function registerHow(key: string, how: HowGuide): void {
  HOW_GUIDES[key] = how;
}
