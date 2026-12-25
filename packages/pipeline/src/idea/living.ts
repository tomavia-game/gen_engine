import { ACTIONS, CONDITIONS, TRIGGERS, type GameSpec, type VocabEntry } from "@gen/spec";

const SCARS = ["scar", "scarred"];
const PEOPLE = ["regard", "regard_reached"];
const TABLES: readonly [string, Record<string, VocabEntry>][] = [["trigger", TRIGGERS], ["condition", CONDITIONS], ["action", ACTIONS]];

export const livingIds = (spec: Pick<GameSpec, "scars" | "npcs">): string[] => [
  ...(spec.scars?.length ? SCARS : []),
  ...(spec.npcs.some((n) => n.memory) ? PEOPLE : []),
];

export function livingVocab(ids: readonly string[]): string {
  const rows = TABLES.flatMap(([kind, table]) => ids.filter((id) => Object.hasOwn(table, id) && table[id]!.enabled !== false).map((id) => `- ${kind} ${id}: ${table[id]!.desc}`));
  return rows.length
    ? `This game can also use these, because its people remember or its places change for good (ids under lastingChanges and remember in the plan). Use them where the player's own act is the reason, and let somebody or something in the game react to them:\n${rows.join("\n")}`
    : "";
}
