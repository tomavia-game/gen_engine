/**
 * Vocabulary coverage: every enabled id in vocab.ts must have an
 * implementation entry. Enemy archetypes and boss patterns that are not built
 * yet are listed as todos; add an id to *_DONE when its module is registered.
 */
import { describe, expect, it } from "vitest";
import {
  ABILITIES, ACTIONS, AIM_MODES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, ELEMENTS, ENEMY_ARCHETYPES, GATE_KINDS,
  ITEM_KINDS, OBJECTIVES, OBJECT_TYPES, TRIGGERS, UPGRADE_STATS, WEAPON_KINDS, available,
  BLOCK_KINDS, FACTION_KINDS, MISSION_FAILS, POI_KINDS, TOOL_KINDS, VEHICLE_KINDS,
  COMPANION_ROLES, CREATURE_KINDS, JOB_KINDS, WORLD_EVENTS,
} from "@gen/spec";
// Open-world systems fill the tables below (and add ids to the core tables) on import.
import "./open/register";
import {
  BLOCK_KIND_IMPLS, FACTION_KIND_IMPLS, MISSION_FAIL_IMPLS, POI_KIND_IMPLS, TOOL_KIND_IMPLS, VEHICLE_KIND_IMPLS,
  COMPANION_ROLE_IMPLS, CREATURE_KIND_IMPLS, JOB_KIND_IMPLS, WORLD_EVENT_IMPLS,
} from "./open/impls";
import { ABILITY_IMPLS } from "./player/abilities";
import { WEAPON_IMPLS } from "./combat/weapons";
import { AIM_IMPLS } from "./combat/aim";
import { ELEMENT_IMPLS } from "./combat/elements";
import { OBJECT_IMPLS } from "./objects";
import { OBJECTIVE_IMPLS } from "./logic/quests";
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "./logic";
import { GATE_IMPLS } from "./logic/gates";
import { ITEM_KIND_IMPLS } from "./logic/items";
import { UPGRADE_STAT_IMPLS } from "./logic/progression";
import { ARCHETYPES } from "./ai/registry";
import { BOSS_PATTERN_IMPLS } from "./boss/registry";
import { BOSS_MOVES } from "./boss/movement";

const tables: [string, Record<string, { enabled?: boolean }>, Record<string, unknown>][] = [
  ["ABILITIES", ABILITIES, ABILITY_IMPLS],
  ["WEAPON_KINDS", WEAPON_KINDS, WEAPON_IMPLS],
  ["AIM_MODES", AIM_MODES, AIM_IMPLS],
  ["ELEMENTS", ELEMENTS, ELEMENT_IMPLS],
  ["OBJECT_TYPES", OBJECT_TYPES, OBJECT_IMPLS],
  ["OBJECTIVES", OBJECTIVES, OBJECTIVE_IMPLS],
  ["TRIGGERS", TRIGGERS, TRIGGER_IMPLS],
  ["CONDITIONS", CONDITIONS, COND_IMPLS],
  ["ACTIONS", ACTIONS, ACTION_IMPLS],
  ["GATE_KINDS", GATE_KINDS, GATE_IMPLS],
  ["ITEM_KINDS", ITEM_KINDS, ITEM_KIND_IMPLS],
  ["UPGRADE_STATS", UPGRADE_STATS, UPGRADE_STAT_IMPLS],
  ["BOSS_MOVEMENT", BOSS_MOVEMENT, BOSS_MOVES],
  // Open world (docs/OPENWORLD.md)
  ["VEHICLE_KINDS", VEHICLE_KINDS, VEHICLE_KIND_IMPLS],
  ["FACTION_KINDS", FACTION_KINDS, FACTION_KIND_IMPLS],
  ["POI_KINDS", POI_KINDS, POI_KIND_IMPLS],
  ["BLOCK_KINDS", BLOCK_KINDS, BLOCK_KIND_IMPLS],
  ["TOOL_KINDS", TOOL_KINDS, TOOL_KIND_IMPLS],
  ["MISSION_FAILS", MISSION_FAILS, MISSION_FAIL_IMPLS],
  // Fleshing out open worlds (docs/FLESHOUT.md)
  ["WORLD_EVENTS", WORLD_EVENTS, WORLD_EVENT_IMPLS],
  ["COMPANION_ROLES", COMPANION_ROLES, COMPANION_ROLE_IMPLS],
  ["JOB_KINDS", JOB_KINDS, JOB_KIND_IMPLS],
  ["CREATURE_KINDS", CREATURE_KINDS, CREATURE_KIND_IMPLS],
];

describe("vocabulary coverage", () => {
  for (const [name, vocab, impls] of tables) {
    for (const id of available(vocab as never)) {
      it(`${name}.${id} is implemented`, () => {
        expect(impls[id], `${name}.${id}`).toBeDefined();
      });
    }
  }
});

/** Archetypes with a real module. The follow-up adds ids here as it builds them. */
const ARCHETYPES_DONE = Object.keys(ENEMY_ARCHETYPES);
/** Boss patterns with a real module. */
const PATTERNS_DONE = Object.keys(BOSS_PATTERNS);

describe("enemy archetypes", () => {
  for (const id of available(ENEMY_ARCHETYPES)) {
    if (ARCHETYPES_DONE.includes(id)) it(`${id} is implemented`, () => expect(ARCHETYPES[id]).toBeDefined());
    else it.todo(`${id} is implemented`);
  }
});

describe("boss patterns", () => {
  for (const id of available(BOSS_PATTERNS)) {
    if (PATTERNS_DONE.includes(id)) it(`${id} is implemented`, () => expect(BOSS_PATTERN_IMPLS[id]).toBeDefined());
    else it.todo(`${id} is implemented`);
  }
});
