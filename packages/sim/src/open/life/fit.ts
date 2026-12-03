/**
 * Static questions about a spec's life block, for @gen/verify (`@gen/sim/open/life/fit`).
 * Answers come from the same event modules the game runs, so a check never disagrees
 * with what the engine will do.
 */
import type { GameSpec } from "@gen/spec";
import { EVENTS } from "./events";

/** Why street event `kind` cannot happen in this game, "" when it can. Unknown kinds: "not implemented". */
export function eventUnfit(spec: GameSpec, kind: string): string {
  const impl = EVENTS[kind];
  return impl ? impl.unfit(spec) : "the engine does not run this kind";
}

/** The street event kinds the engine runs. */
export const SHIPPED_EVENT_KINDS: readonly string[] = Object.keys(EVENTS);
