import { parseSpec, type GameSpec } from "../spec";
import { sideEmberwake } from "./side_emberwake";
import { topLanternfox } from "./top_lanternfox";
import { openSaltmarrow } from "./open_saltmarrow";
import { openSunderedVale } from "./open_sundered_vale";

/**
 * Open-world reference games (docs/OPENWORLD.md): a city sandbox and a survival
 * sandbox. The bots play every story mission and the finale of both to the end on
 * seeds 1 to 3 (packages/verify, open-world acceptance), so they are also in FIXTURES;
 * this map stays for code that wants only the open worlds.
 */
export const OPEN_FIXTURES: Record<string, GameSpec> = {
  open_saltmarrow: parseSpec(openSaltmarrow),
  open_sundered_vale: parseSpec(openSunderedVale),
};

/** Regional reference games (one layout per region, no open world). */
export const REGIONAL_FIXTURES: Record<string, GameSpec> = {
  side_emberwake: parseSpec(sideEmberwake),
  top_lanternfox: parseSpec(topLanternfox),
};

/** Hand-written reference games, regional and open-world. Every package tests against these. */
export const FIXTURES: Record<string, GameSpec> = { ...REGIONAL_FIXTURES, ...OPEN_FIXTURES };

export { sideEmberwake, topLanternfox, openSaltmarrow, openSunderedVale };
