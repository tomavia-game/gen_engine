import { inputLabel, type ControlKind } from "@gen/spec";
import { boundFor } from "../../input/inForce";
import { CONTROL_DEFAULTS } from "@gen/spec";

const TRIES = ["KeyO", "KeyI", "KeyU", "KeyY", "KeyN", "KeyT", "Comma", "Period"] as const;

export function boardKey(kind: ControlKind): string {
  const bound = new Set(Object.values(boundFor(kind)?.keyboard ?? CONTROL_DEFAULTS[kind].keyboard).flat());
  return TRIES.find((k) => !bound.has(k)) ?? TRIES[0];
}

export const boardKeyLabel = (kind: ControlKind): string => inputLabel("keyboard", boardKey(kind));

export function digitIndex(e: Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey">): number {
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  return n && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey ? Number(n[1]) - 1 : -1;
}
