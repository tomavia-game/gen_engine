/**
 * Registers the vehicle system (S2): its OpenSystem, the world spawn kind "vehicle",
 * VEHICLE_KINDS, and its ids in the core trigger, condition, action, gate, item kind
 * and ability tables.
 */
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../../logic";
import { GATE_IMPLS } from "../../logic/gates";
import { ITEM_KIND_IMPLS } from "../../logic/items";
import { ABILITY_IMPLS } from "../../player/abilities";
import { VEHICLE_KIND_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { registerSpawnKind } from "../core";
import { freeBox } from "./api";
import { boxBlocked } from "./drive";
import { shotAtDriver } from "./collide";
import { registerDriverShield } from "../../combat/projectiles";
import { makeVehicle } from "./entity";
import { vehicleStats } from "./stats";
import { VEHICLE_KINDS_IMPL } from "./kinds";
import { VEHICLE_ABILITIES, VEHICLE_ACTIONS, VEHICLE_CONDS, VEHICLE_GATES, VEHICLE_ITEMS, VEHICLE_TRIGGERS } from "./logic";
import { vehicleSystem } from "./system";

registerOpenSystem(vehicleSystem);
registerDriverShield((g, shot, p) => (g.spec.open ? shotAtDriver(g, shot, p) : false));
registerSpawnKind("vehicle", (g, sp) => {
  // A collider that touches something it cannot sit on (a boat moored by a pier) moves to the nearest free spot.
  const st = vehicleStats(g.spec, sp.ref);
  const at = st && boxBlocked(g, st, sp.x, sp.y) ? freeBox(g, g.area, st, sp.x, sp.y, 4) : null;
  return makeVehicle(g, sp.ref, at?.x ?? sp.x, at?.y ?? sp.y, { dir: sp.props?.dir ?? 0, owned: !!sp.props?.owned });
});
Object.assign(VEHICLE_KIND_IMPLS, VEHICLE_KINDS_IMPL);
Object.assign(TRIGGER_IMPLS, VEHICLE_TRIGGERS);
Object.assign(COND_IMPLS, VEHICLE_CONDS);
Object.assign(ACTION_IMPLS, VEHICLE_ACTIONS);
Object.assign(GATE_IMPLS, VEHICLE_GATES);
Object.assign(ITEM_KIND_IMPLS, VEHICLE_ITEMS);
Object.assign(ABILITY_IMPLS, VEHICLE_ABILITIES);
