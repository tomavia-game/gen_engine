/**
 * The engine vocabulary as prompt text. Byte-stable per view (and memoised),
 * so it sits in the cached prefix of every stage's system prompt.
 *
 * Open-world games (`open`) see the open-world vocabulary too: the open-world
 * ids of the shared tables and the open-world tables (docs/OPENWORLD.md).
 * Every other game's text leaves them out, so it is exactly what it was before
 * open worlds existed.
 */
import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BLOCK_KINDS, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, DISTRICT_STYLES, ELEMENTS,
  ENEMY_ARCHETYPES, FACTION_KINDS, GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MISSION_FAILS, MISSION_KINDS, MUSIC_MOODS, OBJECTIVES,
  OBJECT_TYPES, POI_KINDS, SFX_KITS, TOOL_KINDS, TREATMENTS, TRIGGERS, UI_THEMES, UPGRADE_STATS, VEHICLE_KINDS, WEAPON_KINDS, WEATHER,
  type VocabEntry, type View,
} from "@gen/spec";
import { PALETTES, describeOpen, describeRegional } from "@gen/design";

const memo = new Map<string, string>();

export type VocabPart = "player" | "enemies" | "world" | "logic" | "look" | "open" | "all";

export function vocabText(view: View, parts: VocabPart[] = ["all"], open = false): string {
  const key = `${view}|${parts.join(",")}|${open ? "open" : ""}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const want = (p: VocabPart) => parts.includes("all") || parts.includes(p);
  const d = (t: Record<string, VocabEntry>, v?: View) => (open ? describeOpen(t, v) : describeRegional(t, v));
  const s: string[] = [`# Engine vocabulary (${view} view). Use these ids verbatim; nothing else exists.`];
  s.push("Tiers are integers 1..5 (1 low, 3 standard, 5 extreme). Code turns tiers into numbers; never write raw stats.");
  if (want("player")) {
    s.push(`## Abilities\n${d(ABILITIES, view)}`);
    s.push(`## Weapon kinds\n${d(WEAPON_KINDS, view)}`);
    s.push(`## Aim modes\n${d(AIM_MODES, view)}`);
    s.push(`## Elements\n${d(ELEMENTS, view)}`);
    s.push(`## Item kinds\n${d(ITEM_KINDS, view)}`);
    s.push(`## Upgrade stats\n${d(UPGRADE_STATS, view)}`);
  }
  if (want("enemies")) {
    s.push(`## Enemy archetypes\n${d(ENEMY_ARCHETYPES, view)}`);
    s.push(`## Boss attack patterns (every one is telegraphed by the engine)\n${d(BOSS_PATTERNS, view)}`);
    s.push(`## Boss movement\n${d(BOSS_MOVEMENT, view)}`);
  }
  if (want("world")) {
    s.push(`## Biomes\n${d(BIOMES, view)}`);
    s.push(`## Region layouts\n${d(LAYOUTS, view)}`);
    s.push(`## Pacing beats (ordered inside a region; the generator builds geometry from them)\n${d(BEATS, view)}`);
    s.push(`## Object types\n${d(OBJECT_TYPES, view)}`);
    s.push(`## Lighting\n${d(LIGHTING, view)}`);
    s.push(`## Weather\n${d(WEATHER, view)}`);
  }
  if (want("logic")) {
    s.push(`## Gate kinds (on connections and objects)\n${d(GATE_KINDS, view)}`);
    s.push(`## Quest objectives\n${d(OBJECTIVES, view)}`);
    s.push(`## Rule triggers\n${d(TRIGGERS, view)}`);
    s.push(`## Conditions (op: is/not for flags; eq ne lt le gt ge for numbers; inactive/active/done for quests)\n${d(CONDITIONS, view)}`);
    s.push(`## Actions\n${d(ACTIONS, view)}`);
  }
  if (want("look")) {
    s.push(`## Render treatments\n${d(TREATMENTS, view)}`);
    s.push(`## UI themes\n${d(UI_THEMES, view)}`);
    s.push(`## Music moods\n${d(MUSIC_MOODS, view)}`);
    s.push(`## Sound kits\n${d(SFX_KITS, view)}`);
    s.push(`## Region palettes\n${PALETTES.map((p) => `- ${p.id}: ${p.desc}`).join("\n")}`);
  }
  if (open && (want("open") || want("world") || want("logic"))) {
    s.push(`# Open world vocabulary\nEvery top_open region is a district of one seamless world. Missions are quests offered by a giver on the map.`);
    s.push(`## District styles\n${describeOpen(DISTRICT_STYLES, view)}`);
    s.push(`## Point-of-interest kinds (on landmarks of districts)\n${describeOpen(POI_KINDS, view)}`);
    s.push(`## Vehicle kinds\n${describeOpen(VEHICLE_KINDS, view)}`);
    s.push(`## Faction kinds\n${describeOpen(FACTION_KINDS, view)}`);
    s.push(`## Block kinds (survival)\n${describeOpen(BLOCK_KINDS, view)}`);
    s.push(`## Tool kinds (survival)\n${describeOpen(TOOL_KINDS, view)}`);
    s.push(`## Mission kinds\n- ${MISSION_KINDS.join("\n- ")}`);
    s.push(`## Mission fail conditions\n${describeOpen(MISSION_FAILS, view)}`);
  }
  const text = s.join("\n\n");
  memo.set(key, text);
  return text;
}
