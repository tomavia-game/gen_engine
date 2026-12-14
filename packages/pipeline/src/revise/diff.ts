/**
 * What a revision changed, in plain words for the creator (RevisionOutput.changes, the
 * history entry on the game). Deterministic: built from the two specs only.
 */
import type { GameSpec } from "@gen/spec";

/** Plain lines saying what differs between the game before and the game after. Empty when nothing a player could notice differs. */
export function diffSpecs(before: GameSpec, after: GameSpec): string[] {
  // Placeholder until the real diff lands (stream E, W2).
  return JSON.stringify(before) === JSON.stringify(after) ? [] : ["The game was changed as you asked."];
}
