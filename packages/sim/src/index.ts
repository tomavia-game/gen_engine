/**
 * @gen/sim: the deterministic simulation that plays every game spec.
 * See ARCHITECTURE.md for internals and extension points.
 */
import type { CreateSim } from "@gen/spec";
import { Game } from "./game";

export const createSim: CreateSim = (options) => new Game(options);

export { Game };
export { ARCHETYPES } from "./ai/registry";
export { BOSS_PATTERN_IMPLS } from "./boss/registry";
