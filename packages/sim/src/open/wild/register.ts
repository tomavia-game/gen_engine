/**
 * V1 survival depth: hunger and food, crops, animals and taming, fishing (docs/FLESHOUT.md).
 *
 * Registers the package's OpenSystem (order 32), its ids in the core tables (objective
 * tame, trigger tamed, item kinds food and seed), the open-world tables (block kind crop,
 * tool kind rod, POI kind fishing, every creature kind) and its guide entries.
 */
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { TRIGGER_IMPLS } from "../../logic";
import { BLOCK_KIND_IMPLS, CREATURE_KIND_IMPLS, POI_KIND_IMPLS, TOOL_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { registerWildGuide } from "./guide";
import { registerWildHow } from "./how";
import {
  WILD_BLOCK_KINDS, WILD_CREATURE_KINDS, WILD_ITEM_KINDS, WILD_OBJECTIVES, WILD_POI_KINDS, WILD_TOOL_KINDS, WILD_TRIGGERS,
} from "./logic";
import { wildSystem } from "./system";

registerOpenSystem(wildSystem);
Object.assign(OBJECTIVE_IMPLS, WILD_OBJECTIVES);
Object.assign(TRIGGER_IMPLS, WILD_TRIGGERS);
Object.assign(ITEM_KIND_IMPLS, WILD_ITEM_KINDS);
Object.assign(BLOCK_KIND_IMPLS, WILD_BLOCK_KINDS);
Object.assign(TOOL_KIND_IMPLS, WILD_TOOL_KINDS);
Object.assign(POI_KIND_IMPLS, WILD_POI_KINDS);
Object.assign(CREATURE_KIND_IMPLS, WILD_CREATURE_KINDS);
registerWildGuide();
registerWildHow();
