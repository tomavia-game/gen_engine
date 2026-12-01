import { parseSpec, type GameSpec } from "../spec";
import { sideEmberwake } from "./side_emberwake";
import { topLanternfox } from "./top_lanternfox";

/** Hand-written reference games. Every package tests against these. */
export const FIXTURES: Record<string, GameSpec> = {
  side_emberwake: parseSpec(sideEmberwake),
  top_lanternfox: parseSpec(topLanternfox),
};

export { sideEmberwake, topLanternfox };
