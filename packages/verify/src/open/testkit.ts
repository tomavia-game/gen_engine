/** Test helpers for the open-world checks. */
import * as spec from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";

export type OpenFixtureName = "open_saltmarrow" | "open_sundered_vale";

export const openFixture = (name: OpenFixtureName): GameSpec => structuredClone(OPEN_FIXTURES[name]!);

/**
 * Remove `enabled: false` from every vocabulary entry; returns a function that puts it back.
 * Every open-world id is enabled now, so this changes nothing the open fixtures use; it is
 * kept for scripts and tests written before that (the fixtures tests no longer call it).
 */
export function enableOpenVocab(): () => void {
  const touched: { enabled?: boolean }[] = [];
  for (const table of Object.values(spec)) {
    if (!table || typeof table !== "object" || Array.isArray(table)) continue;
    for (const entry of Object.values(table as Record<string, unknown>)) {
      if (entry && typeof entry === "object" && "desc" in entry && (entry as { enabled?: boolean }).enabled === false) {
        delete (entry as { enabled?: boolean }).enabled;
        touched.push(entry as { enabled?: boolean });
      }
    }
  }
  return () => { for (const e of touched) e.enabled = false; };
}
