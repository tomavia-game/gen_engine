import type { CreateSim } from "@gen/spec";
import { Game } from "./game";

export const createSim: CreateSim = (options) => new Game(options);

export { Game };
export { ARCHETYPES } from "./ai/registry";
export { BOSS_PATTERN_IMPLS } from "./boss/registry";
export { SEALED_ROOM_LINE } from "./guide/index";
export { isScarred } from "./scars";
export { npcGone, regardDeed, regardOfNpc } from "./regard";
