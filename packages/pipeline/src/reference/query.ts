import { cleanAxes } from "./axes";
import { conceptLine, keywordsOf } from "./keywords";
import type { ReferenceQuery } from "./similarity";

export function queryOf(input: { axes: Record<string, string>; open?: string; prompt: string; mature: boolean }): ReferenceQuery {
  const axes = cleanAxes(input.axes);
  const kind = input.open ? "open" : "regional";
  const view = kind === "open" ? "top" : axes.view === "top" ? "top" : "side";
  const family = input.open ?? "";
  const keywords = keywordsOf(input.prompt);
  return {
    mature: input.mature,
    what: { kind, view, render: kind === "open" ? "3d" : "2d", family, axes, keywords, concept: conceptLine({ kind, view, family, axes, keywords }) },
  };
}
