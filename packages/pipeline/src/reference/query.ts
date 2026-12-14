/**
 * The query side of the reference check: what the game being made is, in a card's terms,
 * from what is known before anything is written (the axes, the open-world family, the prompt).
 */
import { cleanAxes } from "./axes";
import { conceptLine, keywordsOf } from "./keywords";
import type { ReferenceQuery } from "./similarity";

/**
 * A query from the run's axes (axesRecord(run.axes)), the open-world family ("" or absent for a
 * regional game), the creator's request and the 18+ confirmation. No embedding: referenceCheck
 * adds one only when a card could use it.
 */
export function queryOf(input: { axes: Record<string, string>; open?: string; prompt: string; mature: boolean }): ReferenceQuery {
  const axes = cleanAxes(input.axes);
  const kind = input.open ? "open" : "regional";
  // Open worlds are always seen from above (run.ts sets the view so).
  const view = kind === "open" ? "top" : axes.view === "top" ? "top" : "side";
  const family = input.open ?? "";
  const keywords = keywordsOf(input.prompt);
  return {
    mature: input.mature,
    what: { kind, view, render: kind === "open" ? "3d" : "2d", family, axes, keywords, concept: conceptLine({ kind, view, family, axes, keywords }) },
  };
}
