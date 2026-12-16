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
/** The guide's line while a room that shuts its doors holds the player (tests in other packages compare against it). */
export { SEALED_ROOM_LINE } from "./guide/index";
