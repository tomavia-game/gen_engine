/**
 * X1 exploration: buildings to enter, rooftops, climbing, vaulting, secrets (docs/FLESHOUT.md).
 *
 * Registers the package's OpenSystem (order 15), the `discover` objective, the
 * `discovered` and `entered_building` triggers, the `note` item kind, the `vault` and
 * `climb` abilities, the guide's describer for `discover` and its route guide for roofs,
 * and the level rules for hits and shots.
 */
import { HIT_VETOES } from "../../combat/damage";
import { SHOT_HOOKS } from "../../combat/projectiles";
import { TRIGGER_IMPLS } from "../../logic";
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { ABILITY_IMPLS } from "../../player/abilities";
import { registerOpenSystem } from "../systems";
import { registerExploreGuide } from "./guide";
import { registerExploreHow } from "./how";
import { EXPLORE_ABILITIES, EXPLORE_ITEM_KINDS, EXPLORE_OBJECTIVES, EXPLORE_TRIGGERS } from "./logic";
import { levelVeto, roofShot } from "./reach";
import { exploreSystem } from "./system";

registerOpenSystem(exploreSystem);
Object.assign(OBJECTIVE_IMPLS, EXPLORE_OBJECTIVES);
Object.assign(TRIGGER_IMPLS, EXPLORE_TRIGGERS);
Object.assign(ITEM_KIND_IMPLS, EXPLORE_ITEM_KINDS);
Object.assign(ABILITY_IMPLS, EXPLORE_ABILITIES);
HIT_VETOES.push(levelVeto);
SHOT_HOOKS.push(roofShot);
registerExploreGuide();
registerExploreHow();
