/**
 * Registers survival (S4): its OpenSystem, its ids in the core logic, gate, item and object
 * tables, its block and tool kind tables, the spawn veto for light blocks and beds, and
 * those as shelters for the night (shelter.ts).
 */
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { GATE_IMPLS } from "../../logic/gates";
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { OBJECT_IMPLS } from "../../objects";
import { setHandHook } from "../../combat/weapons";
import { registerSpawnVeto } from "../core";
import { BLOCK_KIND_IMPLS, TOOL_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import {
  SURVIVAL_ACTIONS, SURVIVAL_BLOCK_KINDS, SURVIVAL_CONDS, SURVIVAL_GATES, SURVIVAL_ITEM_KINDS, SURVIVAL_OBJECTS, SURVIVAL_TOOL_KINDS,
  SURVIVAL_TRIGGERS,
} from "./logic";
import { survivalSystem, survivalVeto } from "./system";
import { handAtBlock } from "./mining";
import { registerShelters } from "../core/night";
import { survivalShelters } from "./shelter";

registerOpenSystem(survivalSystem);
Object.assign(TRIGGER_IMPLS, SURVIVAL_TRIGGERS);
Object.assign(COND_IMPLS, SURVIVAL_CONDS);
Object.assign(ACTION_IMPLS, SURVIVAL_ACTIONS);
Object.assign(GATE_IMPLS, SURVIVAL_GATES);
Object.assign(ITEM_KIND_IMPLS, SURVIVAL_ITEM_KINDS);
Object.assign(OBJECT_IMPLS, SURVIVAL_OBJECTS);
Object.assign(BLOCK_KIND_IMPLS, SURVIVAL_BLOCK_KINDS);
Object.assign(TOOL_KIND_IMPLS, SURVIVAL_TOOL_KINDS);
registerSpawnVeto(survivalVeto);
registerShelters(survivalShelters);

// A weapon that does not swing (a bow) leaves the hands free for blocks.
setHandHook(handAtBlock);
