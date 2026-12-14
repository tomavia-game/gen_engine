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
import type { Game } from "../game";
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

/**
 * Stage rules of systems outside the guide that change what a stage still asks for. `fresh`: copies a
 * collect stage has counted since it began, when it counts gains rather than what is held (open-world
 * missions, open/missions/fresh.ts); null when the stage counts what is held.
 */
export const STAGE_RULES: { fresh?: (g: Game, q: QuestData) => number | null } = {};

/** Register (or replace) one objective type's describer and targeter. */
export function registerObjectiveGuide(type: string, guide: ObjectiveGuide): void {
  OBJECTIVE_GUIDES[type] = guide;
}

/* ------------------------------------------------------------ how (K1) */

/**
 * What a `how` line is written from: the game, the objective or gate the step is about
 * (when it is one), and the name of the person or thing it is about, in sentence form
 * ("Rook", "the Courier Van", "Stone"). `driving` is true while the player is in a vehicle.
 */
export interface HowCtx {
  g: Game;
  o?: Objective;
  gate?: GateSpec;
  name: string;
  driving: boolean;
}

/**
 * How to do a step: the control and the method in one plain sentence with control tokens
 * ("Walk up to Rook and press {interact}."), or "" when the instruction says it all.
 */
export type HowGuide = (h: HowCtx) => string;

/**
 * `how` lines by key. A key is an objective type ("steal"), `gate:<kind>` ("gate:tool")
 * for a step that passes a gate, or `step:<what>` for the steps the planner works back
 * through (talk, buy, pickup, open, break, use, fight, mine, craft, place,
 * enter_vehicle, reach). Every objective type and gate kind an open world can use has an
 * entry (guide/how.ts fills the existing ones); a system that adds an objective type
 * registers its line with `registerHow` from its own register.ts.
 */
export const HOW_GUIDES: Record<string, HowGuide> = {};

/** Register (or replace) one `how` line. */
export function registerHow(key: string, how: HowGuide): void {
  HOW_GUIDES[key] = how;
}
