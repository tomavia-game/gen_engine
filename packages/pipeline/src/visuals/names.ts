/**
 * The game's own name for the thing behind a slot or a state's subject, for the creator's page
 * (apps/web/lib/notes.ts reads `VisualCoverage.items[].name`, `VisualBaseItem.name`). The look text is a search
 * phrase and never a name; a thing with no name in the spec gets none here, and the page then uses plain words.
 */
import type { GameSpec } from "@gen/spec";
import { fleshTables, openTables } from "@gen/spec";

const clean = (s: string | undefined): string | undefined => {
  const t = s?.trim();
  return t ? t : undefined;
};

/** The name of the thing a slot key stands for (`enemy:<id>`, `npc:<id>`, `item:<id>`...), when the spec gives one. */
export function slotName(spec: GameSpec, key: string): string | undefined {
  if (key === "player") return clean(spec.player.name);
  const i = key.indexOf(":");
  if (i < 0) return undefined;
  const head = key.slice(0, i);
  const id = key.slice(i + 1);
  const byId = <T extends { id: string; name?: string }>(xs: readonly T[] | undefined) => clean(xs?.find((x) => x.id === id)?.name);
  switch (head) {
    case "enemy": return byId(spec.enemies);
    case "boss": return byId(spec.bosses);
    case "npc": return byId(spec.npcs);
    case "item": return byId(spec.items);
    case "weapon": return byId(spec.weapons);
    case "object": return byId(spec.objects);
    case "landmark": return byId(spec.regions.flatMap((r) => r.landmarks));
    case "vehicle": return byId(openTables(spec).vehicles);
    case "ped": return byId(openTables(spec).peds);
    case "block": return byId(openTables(spec).blocks);
    case "creature": return byId(fleshTables(spec).creatures);
    default: return undefined;
  }
}

/** The slot key a state's subject is named by: its family's own table. "*" (any of them) has no name. */
export function stateSubjectName(spec: GameSpec, state: string, subject: string): string | undefined {
  if (subject === "*") return undefined;
  const family = state.split(".")[0];
  if (family === "player") return slotName(spec, "player");
  if (family === "enemy" || family === "boss" || family === "vehicle" || family === "block" || family === "object") return slotName(spec, `${family}:${subject}`);
  return undefined;
}
