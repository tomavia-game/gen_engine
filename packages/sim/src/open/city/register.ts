/**
 * Registers the city system (C1 city depth: side jobs, property, selling, armour, being
 * busted; docs/FLESHOUT.md): its OpenSystem, its ids in the core tables (objectives job
 * and buy, triggers job_done and property_bought, condition owns, action give_property,
 * item kind armor), the property and job place kinds, the job kinds, the guide's
 * instructions for its objectives, the player damage hook (armour, arrests) and the
 * spawn veto around owned safehouses.
 */
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { OBJECTIVE_IMPLS } from "../../logic/quests";
import { setPlayerHurtHook } from "../../combat/damage";
import { registerSpawnVeto } from "../core";
import { registerArrestFirst } from "../crime";
import { JOB_KIND_IMPLS, POI_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { absorb } from "./armor";
import { arrestFirst, bustInsteadOfDeath } from "./busted";
import { usesCity } from "./data";
import { registerCityGuides } from "./guide";
import { registerCityHow } from "./how";
import { JOB_KINDS_IMPL } from "./kinds";
import { CITY_ACTIONS, CITY_CONDS, CITY_ITEM_KINDS, CITY_OBJECTIVES, CITY_TRIGGERS, cityPoiKinds } from "./logic";
import { nearOwnedSafehouse } from "./property";
import { citySystem } from "./system";

registerOpenSystem(citySystem);
Object.assign(OBJECTIVE_IMPLS, CITY_OBJECTIVES);
Object.assign(TRIGGER_IMPLS, CITY_TRIGGERS);
Object.assign(COND_IMPLS, CITY_CONDS);
Object.assign(ACTION_IMPLS, CITY_ACTIONS);
Object.assign(ITEM_KIND_IMPLS, CITY_ITEM_KINDS);
Object.assign(POI_KIND_IMPLS, cityPoiKinds());
Object.assign(JOB_KIND_IMPLS, JOB_KINDS_IMPL);
registerCityGuides();
registerCityHow();
registerSpawnVeto(nearOwnedSafehouse);
setPlayerHurtHook((g, dmg, o) => (usesCity(g) ? bustInsteadOfDeath(g, absorb(g, dmg), o) : dmg));
registerArrestFirst(arrestFirst);
