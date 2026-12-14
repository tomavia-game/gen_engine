/**
 * The four games of the elements suite: the two regional fixtures' authoring sections as
 * `scripts/elements.ts pick --fixtures` builds them (decompile), and two stored generated games
 * copied into `games/` so a later smoke run cannot change them.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { decompile } from "@gen/pipeline/compile/decompile";
import type { Authoring } from "@gen/pipeline/compile/compile";
import type { Axes } from "@gen/pipeline/authoring/axes";
import type { EncountersOut } from "@gen/pipeline/authoring/schemas";

const here = path.dirname(fileURLToPath(import.meta.url));

export interface ElementsGame {
  id: string;
  label: string;
  axes: Axes;
  sections: Omit<Authoring, "seed" | "axes" | "encounters">;
  /** The game's own encounters with no behaviours: only the dry run's fake model answers with them. */
  dryEncounters: EncountersOut;
}

const STORED: { id: string; label: string }[] = [
  { id: "stored_fox_courier", label: "Generated: top-view fox courier story (regional-check, Claude line-up)" },
  { id: "stored_lighthouse_cat", label: "Generated: top-view lighthouse cat adventure (savant-a, SubQ Savant)" },
];

let games: ElementsGame[] | undefined;
export function elementsGames(): ElementsGame[] {
  if (games) return games;
  const fixtures = Object.entries(REGIONAL_FIXTURES).map(([id, spec]): ElementsGame => {
    const d = decompile(spec);
    return {
      id, label: `Fixture: ${spec.meta.title} (${spec.meta.view} view)`, axes: d.axes,
      sections: { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, tables: d.tables },
      dryEncounters: { ...(d.encounters as EncountersOut), behaviors: [] },
    };
  });
  const stored = STORED.map((s): ElementsGame => {
    const g = JSON.parse(readFileSync(path.join(here, "games", `${s.id}.json`), "utf8"));
    return { ...s, axes: g.axes, sections: g.sections, dryEncounters: g.dryEncounters };
  });
  return (games = [...fixtures, ...stored]);
}
