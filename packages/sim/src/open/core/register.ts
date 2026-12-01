/**
 * Registers the open core: its OpenSystem, its ids in the core logic and object tables,
 * the POI services table, and the district-aware wrappers of reach, clear and in_region.
 */
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { OBJECT_IMPLS } from "../../objects";
import { POI_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { registerDistrictLogic } from "./district";
import { CORE_ACTIONS, CORE_CONDS, CORE_TRIGGERS } from "./logic";
import { CORE_OBJECTS } from "./objects";
import { CORE_POI_KINDS } from "./poi";
import { coreSystem } from "./system";

registerOpenSystem(coreSystem);
Object.assign(TRIGGER_IMPLS, CORE_TRIGGERS);
Object.assign(COND_IMPLS, CORE_CONDS);
Object.assign(ACTION_IMPLS, CORE_ACTIONS);
Object.assign(OBJECT_IMPLS, CORE_OBJECTS);
// Another system may already have put its own entry for a kind (S3: armory, garage); keep theirs.
for (const k in CORE_POI_KINDS) POI_KIND_IMPLS[k] ??= CORE_POI_KINDS[k];
registerDistrictLogic();
