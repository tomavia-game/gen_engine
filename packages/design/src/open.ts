/**
 * Open-world vocabulary and families (docs/OPENWORLD.md).
 *
 * Open-world ids are enabled in @gen/spec once the simulation implements
 * them, but they are meant for open worlds only: the pipeline generates open
 * worlds with the ids listed here (`openAvailable`), and every other game uses
 * `regionalAvailable`, which leaves them out, so ordinary games are authored and
 * compiled from exactly the vocabulary they had before open worlds existed.
 * Design data for open worlds (genre recipes, pattern cards) is validated
 * against these ids, and `selectPatternCards` keeps open-world cards out of
 * other games.
 *
 * The list is explicit on purpose: `open.test.ts` checks that every disabled id
 * in the vocabulary is either listed here or deliberately disabled for another
 * reason, so a new disabled id forces a decision.
 */
import {
  ABILITIES, ACTIONS, BIOMES, BLOCK_KINDS, CONDITIONS, DISTRICT_STYLES, FACTION_KINDS, GATE_KINDS, ITEM_KINDS, LAYOUTS,
  MISSION_FAILS, OBJECTIVES, OBJECT_TYPES, OPEN_FAMILIES, POI_KINDS, TOOL_KINDS, TRIGGERS, VEHICLE_KINDS, WEAPON_KINDS,
  available, ids, type OpenFamily, type VocabEntry, type View,
} from "@gen/spec";
import type { GenreId } from "./genre_ids";

type Table = Readonly<Record<string, VocabEntry>>;

/** Ids added to existing tables for open worlds, by table. */
const OPEN_ADDITIONS: readonly (readonly [Table, readonly string[]])[] = [
  [ABILITIES, ["hotwire"]],
  [WEAPON_KINDS, ["ranged_auto", "ranged_spray"]],
  [BIOMES, ["downtown", "suburbs", "harbor"]],
  [LAYOUTS, ["top_open", "top_interior"]],
  [OBJECT_TYPES, ["safehouse", "bed", "storage", "garage", "race_gate"]],
  [OBJECTIVES, ["escape", "chase", "race", "escort", "steal", "destroy", "gather", "craft", "build", "drive"]],
  [TRIGGERS, ["vehicle_entered", "vehicle_wrecked", "wanted_changed", "crime", "time_of_day", "night_began", "day_began", "crafted", "block_mined", "block_placed", "mission_failed", "rep_reached"]],
  [CONDITIONS, ["wanted", "in_vehicle", "hour", "night", "rep", "knows_recipe"]],
  [ACTIONS, ["add_wanted", "clear_wanted", "add_rep", "give_money", "give_vehicle", "spawn_vehicle", "set_time", "unlock_recipe", "fail_quest", "mark", "unmark"]],
  [GATE_KINDS, ["tool", "rep", "vehicle"]],
  [ITEM_KINDS, ["tool", "block", "material", "ammo", "vehicle", "blueprint"]],
];

/** Tables that exist only for open worlds: every id in them is open-world vocabulary. */
const OPEN_TABLES: readonly Table[] = [OPEN_FAMILIES, VEHICLE_KINDS, FACTION_KINDS, POI_KINDS, DISTRICT_STYLES, BLOCK_KINDS, TOOL_KINDS, MISSION_FAILS];

/** Disabled ids that are not open-world vocabulary (disabled for their own reasons). */
export const DISABLED_ELSEWHERE: readonly string[] = ["neon"];

const EXTRA = new Map<Table, readonly string[]>(OPEN_ADDITIONS);
for (const t of OPEN_TABLES) EXTRA.set(t, ids(t));

const viewOk = (e: VocabEntry | undefined, view?: View) => !!e && (!view || !e.views || e.views.includes(view));

/** True if `id` is open-world vocabulary of `table` (whether or not it is enabled yet). */
export function isOpenVocab(table: Table, id: string): boolean {
  return EXTRA.get(table)?.includes(id) ?? false;
}

/** Every open-world id of a table, valid in the view. */
export function openIds(table: Table, view?: View): string[] {
  return (EXTRA.get(table) ?? []).filter((id) => viewOk(table[id], view));
}

/**
 * What an open-world game may use from a table: the enabled entries plus the
 * table's open-world ids, in table order. For any other game, use `available`.
 */
export function openAvailable<T extends Table>(table: T, view?: View): (keyof T & string)[] {
  const extra = new Set(openIds(table, view));
  const on = new Set<string>(available(table, view));
  return (Object.keys(table) as (keyof T & string)[]).filter((k) => on.has(k) || extra.has(k));
}

/**
 * What a game that is not an open world may use from a table: the enabled
 * entries without the open-world ids (those need `spec.open` to mean anything).
 */
export function regionalAvailable<T extends Table>(table: T, view?: View): (keyof T & string)[] {
  const extra = EXTRA.get(table);
  return extra ? available(table, view).filter((k) => !extra.includes(k)) : available(table, view);
}

/** `regionalAvailable` for ordinary games, `openAvailable` for open worlds. */
export function vocabFor<T extends Table>(table: T, view: View | undefined, open: boolean): (keyof T & string)[] {
  return open ? openAvailable(table, view) : regionalAvailable(table, view);
}

/** "- id: description" lines of a table for an ordinary game's prompts. */
export function describeRegional(table: Table, view?: View): string {
  return regionalAvailable(table, view).map((k) => `- ${k}: ${table[k]!.desc}`).join("\n");
}

/** "- id: description" lines of a table for an open world's prompts. */
export function describeOpen(table: Table, view?: View): string {
  return openAvailable(table, view).map((k) => `- ${k}: ${table[k]!.desc}`).join("\n");
}

/* --------------------------------------------------------------- families */

/** The genre recipes that build open worlds, and the family each builds. */
export const OPEN_GENRES: Readonly<Partial<Record<GenreId, OpenFamily>>> = {
  city_sandbox: "city",
  survival_sandbox: "survival",
  open_adventure: "core",
};

export const isOpenGenre = (g: string): boolean => Object.hasOwn(OPEN_GENRES, g);

/**
 * The open-world family for a genre pair, or "" for a regional game. A city
 * genre with a survival secondary genre (or the reverse) is "both".
 */
export function openFamilyFor(genre: string, secondary = ""): OpenFamily | "" {
  const a = (OPEN_GENRES as Record<string, OpenFamily>)[genre];
  if (!a) return "";
  const b = (OPEN_GENRES as Record<string, OpenFamily>)[secondary];
  if ((a === "city" && b === "survival") || (a === "survival" && b === "city")) return "both";
  return a;
}
