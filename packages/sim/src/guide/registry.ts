/**
 * Extension points of the planner, so systems outside the guide (open-world missions,
 * survival, vehicles) can teach it new objective types, gate kinds and item sources
 * without editing it. Everything registered here must follow the guide's rules: plain
 * sentences built from spec names and world positions, never ids or model prose.
 *
 * - OBJECTIVE_GUIDES: per objective type, a describer (the instruction, a reason when
 *   the step is not the stage itself, and the spot to go to) and optionally a targeter
 *   that overrides the target the spot gives (an entity to follow, or none at all).
 * - GATE_GUIDES: per gate kind the core planner does not know, what opens it.
 * - ITEM_SOURCES: more ways to get an item, tried after pickups, containers, dialogue
 *   and shops and before quests, drops and rules. A source returns null when it does not
 *   apply, so games that do not use it get exactly the answers they had before.
 * - QUEST_STARTERS: more ways a quest starts (a mission offered by its giver).
 * - ROUTE_GUIDES: what stands between the player and a spot that exits and doors do not
 *   show (gated district crossings of an open world). `undefined` means nothing does.
 */
import type { Objective, ObjectiveTarget } from "@gen/spec";
import type { QuestData } from "../data";
import type { GateSpec } from "../logic/gates";
import type { Plan, Planner, Spot } from "./plan";

export interface ObjectiveGuide {
  /** The plan for this objective now: instruction, reason ("" when it is the stage itself), spot. */
  describe(p: Planner, o: Objective, q: QuestData | null): Plan | null;
  /** The target the HUD points at, when the plan's spot is not it (null: no single place). */
  target?(p: Planner, o: Objective, q: QuestData | null, plan: Plan): ObjectiveTarget | null | undefined;
}

export const OBJECTIVE_GUIDES: Record<string, ObjectiveGuide> = {};

/** What opens a gate of a kind the core planner does not know. `what` names the shut thing. */
export type GateGuide = (p: Planner, gate: GateSpec, what: string) => Plan | null;
export const GATE_GUIDES: Record<string, GateGuide> = {};

/** Another way to get `n` of an item (counting what is held). */
export type ItemSource = (p: Planner, item: string, n: number) => Plan | null;
export const ITEM_SOURCES: ItemSource[] = [];

/** Another way a quest starts. */
export type QuestStarter = (p: Planner, quest: string) => Plan | null;
export const QUEST_STARTERS: QuestStarter[] = [];

/** Something in the way to a spot that exits and doors do not show; undefined when nothing is. */
export type RouteGuide = (p: Planner, spot: Spot) => Plan | null | undefined;
export const ROUTE_GUIDES: RouteGuide[] = [];

/** Register (or replace) one objective type's describer and targeter. */
export function registerObjectiveGuide(type: string, guide: ObjectiveGuide): void {
  OBJECTIVE_GUIDES[type] = guide;
}
