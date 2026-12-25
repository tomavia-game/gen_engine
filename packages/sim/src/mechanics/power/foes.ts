import type { Entity } from "../../entity";

export const hasPower = (e: Entity): boolean => !!e.ai.holdsPower;
