import type { GameSpec } from "@gen/spec";
import { EVENTS } from "./events";

export function eventUnfit(spec: GameSpec, kind: string): string {
  const impl = EVENTS[kind];
  return impl ? impl.unfit(spec) : "the engine does not run this kind";
}

export const SHIPPED_EVENT_KINDS: readonly string[] = Object.keys(EVENTS);
