/**
 * Registers the crime system (S3): its OpenSystem, its ids in the core tables (triggers,
 * conditions, actions, the rep gate, the ammo item kind, the arsenal's weapon item kind,
 * the garage object), the faction kinds, the armory and garage services, the kernel's
 * enemy gate and the weapons' ammunition hook.
 */
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { GATE_IMPLS } from "../../logic/gates";
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { OBJECT_IMPLS } from "../../objects";
import { setEnemyGate } from "../../ai/kernel";
import { setAmmoHook } from "../../combat/weapons";
import { FACTION_KIND_IMPLS, POI_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { AMMO_ITEM, ARSENAL_AMMO, weaponItemKind } from "./arsenal";
import { GARAGE_OBJECT, crimePoiKinds } from "./economy";
import { FACTION_KINDS_IMPL, enemyGate } from "./factions";
import { CRIME_ACTIONS, CRIME_CONDS, CRIME_GATES, CRIME_TRIGGERS } from "./logic";
import { crimeSystem } from "./system";
import { wireVehicles } from "./vehicles";
import { wireMissions } from "./missions";

registerOpenSystem(crimeSystem);
Object.assign(TRIGGER_IMPLS, CRIME_TRIGGERS);
Object.assign(COND_IMPLS, CRIME_CONDS);
Object.assign(ACTION_IMPLS, CRIME_ACTIONS);
Object.assign(GATE_IMPLS, CRIME_GATES);
Object.assign(OBJECT_IMPLS, { garage: GARAGE_OBJECT });
// The arsenal wraps the core's weapon item (which it still uses without spec.open.arsenal).
const baseWeapon = ITEM_KIND_IMPLS.weapon!;
Object.assign(ITEM_KIND_IMPLS, { ammo: AMMO_ITEM, weapon: weaponItemKind(baseWeapon) });
Object.assign(FACTION_KIND_IMPLS, FACTION_KINDS_IMPL);
Object.assign(POI_KIND_IMPLS, crimePoiKinds());
setEnemyGate(enemyGate);
wireVehicles();
wireMissions();
setAmmoHook(ARSENAL_AMMO);
