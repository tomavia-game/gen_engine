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
for (const k in CORE_POI_KINDS) POI_KIND_IMPLS[k] ??= CORE_POI_KINDS[k];
registerDistrictLogic();
