import { parseSpec, type GameSpec } from "../spec";
import { sideEmberwake } from "./side_emberwake";
import { topLanternfox } from "./top_lanternfox";
import { openSaltmarrow } from "./open_saltmarrow";
import { openSunderedVale } from "./open_sundered_vale";

/** Hand-written reference games. Every package tests against these. */
export const FIXTURES: Record<string, GameSpec> = {
  side_emberwake: parseSpec(sideEmberwake),
  top_lanternfox: parseSpec(topLanternfox),
};

/**
 * Open-world reference games (docs/OPENWORLD.md): a city sandbox and a survival
 * sandbox. Kept apart from FIXTURES because they use vocabulary that starts disabled;
 * each open-world work package tests against them, and they join FIXTURES once the
 * simulation, world generation and bots play them to the end.
 */
export const OPEN_FIXTURES: Record<string, GameSpec> = {
  open_saltmarrow: parseSpec(openSaltmarrow),
  open_sundered_vale: parseSpec(openSunderedVale),
};

export { sideEmberwake, topLanternfox, openSaltmarrow, openSunderedVale };
