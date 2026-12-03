/**
 * Implementation tables for the open-world vocabulary tables that have no home in the
 * core sim yet. Each work package fills its table from its own register.ts with
 * Object.assign; coverage.test.ts checks every enabled id against these, exactly like
 * the core tables. Values are whatever the owning system needs (often its module).
 *
 * New ids in existing tables (OBJECTIVES, TRIGGERS, CONDITIONS, ACTIONS, GATE_KINDS,
 * ITEM_KINDS, OBJECT_TYPES, WEAPON_KINDS, ABILITIES) go into the existing core tables
 * (OBJECTIVE_IMPLS and so on), also by Object.assign from the owner's register.ts.
 */

/** S2 vehicles: per VEHICLE_KINDS id, how it moves and what blocks it. */
export const VEHICLE_KIND_IMPLS: Record<string, unknown> = {};
/** S3 crime: per FACTION_KINDS id, how members behave toward the player. */
export const FACTION_KIND_IMPLS: Record<string, unknown> = {};
/** S1 core (services) with S3 (armory, garage): per POI_KINDS id, what the place does in play. */
export const POI_KIND_IMPLS: Record<string, unknown> = {};
/** S4 survival: per BLOCK_KINDS id. */
export const BLOCK_KIND_IMPLS: Record<string, unknown> = {};
/** S4 survival: per TOOL_KINDS id. */
export const TOOL_KIND_IMPLS: Record<string, unknown> = {};
/** S5 missions: per MISSION_FAILS id. */
export const MISSION_FAIL_IMPLS: Record<string, unknown> = {};

// docs/FLESHOUT.md: the tables added when open worlds were fleshed out.
/** L1 life: per WORLD_EVENTS id, the module that runs the street event. */
export const WORLD_EVENT_IMPLS: Record<string, unknown> = {};
/** L1 life: per COMPANION_ROLES id. */
export const COMPANION_ROLE_IMPLS: Record<string, unknown> = {};
/** C1 city depth: per JOB_KINDS id. */
export const JOB_KIND_IMPLS: Record<string, unknown> = {};
/** V1 survival depth: per CREATURE_KINDS id. */
export const CREATURE_KIND_IMPLS: Record<string, unknown> = {};
