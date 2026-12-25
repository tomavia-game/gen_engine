import { twistIn } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export const hasPower = (g: Game, e: Entity): boolean =>
  !!e.ai.holdsPower || (e.id % 2 === 1 && !e.ai.duel && twistIn(g.spec.signature!, g.area.regionId) === "foes_have_it");
