import type { Action, Cond } from "@gen/spec";
import type { Game } from "../../game";
import { ACTION_IMPLS, COND_IMPLS } from "../../logic";
import { COMPANION_ROLE_IMPLS, WORLD_EVENT_IMPLS } from "../impls";
import { registerOpenSystem } from "../systems";
import { registerPedBrain } from "../vehicles/peds";
import { pedBrain } from "./bystanders";
import { dismiss, hasCompanion, recruit } from "./companions";
import { EVENTS, startEvent } from "./events";
import { lifeSystem } from "./system";
import { registerLifeHow } from "./how";

registerOpenSystem(lifeSystem);
registerPedBrain(pedBrain);
Object.assign(WORLD_EVENT_IMPLS, EVENTS);
Object.assign(COMPANION_ROLE_IMPLS, {
  fighter: { fights: true, rides: true, heals: false },
  medic: { fights: false, rides: true, heals: true },
  gunner: { fights: true, rides: true, heals: false, shootsRiding: true },
});
Object.assign(ACTION_IMPLS, {
  recruit: (g: Game, a: Action) => {
    if (g.spec.open) recruit(g, a.ref);
  },
  dismiss: (g: Game, a: Action) => {
    if (g.spec.open && g.d.ow?.life) dismiss(g, a.ref);
  },
  world_event: (g: Game, a: Action) => {
    if (g.spec.open) startEvent(g, a.ref);
  },
});
Object.assign(COND_IMPLS, {
  has_companion: (g: Game, c: Cond) => (c.op === "not" ? !hasCompanion(g, c.ref) : hasCompanion(g, c.ref)),
});
registerLifeHow();
