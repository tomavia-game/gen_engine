/**
 * The engine vocabulary as prompt text. Byte-stable per view (and memoised),
 * so it sits in the cached prefix of every stage's system prompt.
 */
import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, ELEMENTS, ENEMY_ARCHETYPES,
  GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS, OBJECTIVES, OBJECT_TYPES, SFX_KITS, TREATMENTS, TRIGGERS,
  UI_THEMES, UPGRADE_STATS, WEAPON_KINDS, WEATHER, describe, type View,
} from "@gen/spec";
import { PALETTES } from "@gen/design";

const memo = new Map<string, string>();

export type VocabPart = "player" | "enemies" | "world" | "logic" | "look" | "all";

export function vocabText(view: View, parts: VocabPart[] = ["all"]): string {
  const key = `${view}|${parts.join(",")}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const want = (p: VocabPart) => parts.includes("all") || parts.includes(p);
  const s: string[] = [`# Engine vocabulary (${view} view). Use these ids verbatim; nothing else exists.`];
  s.push("Tiers are integers 1..5 (1 low, 3 standard, 5 extreme). Code turns tiers into numbers; never write raw stats.");
  if (want("player")) {
    s.push(`## Abilities\n${describe(ABILITIES, view)}`);
    s.push(`## Weapon kinds\n${describe(WEAPON_KINDS, view)}`);
    s.push(`## Aim modes\n${describe(AIM_MODES, view)}`);
    s.push(`## Elements\n${describe(ELEMENTS, view)}`);
    s.push(`## Item kinds\n${describe(ITEM_KINDS, view)}`);
    s.push(`## Upgrade stats\n${describe(UPGRADE_STATS, view)}`);
  }
  if (want("enemies")) {
    s.push(`## Enemy archetypes\n${describe(ENEMY_ARCHETYPES, view)}`);
    s.push(`## Boss attack patterns (every one is telegraphed by the engine)\n${describe(BOSS_PATTERNS, view)}`);
    s.push(`## Boss movement\n${describe(BOSS_MOVEMENT, view)}`);
  }
  if (want("world")) {
    s.push(`## Biomes\n${describe(BIOMES, view)}`);
    s.push(`## Region layouts\n${describe(LAYOUTS, view)}`);
    s.push(`## Pacing beats (ordered inside a region; the generator builds geometry from them)\n${describe(BEATS, view)}`);
    s.push(`## Object types\n${describe(OBJECT_TYPES, view)}`);
    s.push(`## Lighting\n${describe(LIGHTING, view)}`);
    s.push(`## Weather\n${describe(WEATHER, view)}`);
  }
  if (want("logic")) {
    s.push(`## Gate kinds (on connections and objects)\n${describe(GATE_KINDS, view)}`);
    s.push(`## Quest objectives\n${describe(OBJECTIVES, view)}`);
    s.push(`## Rule triggers\n${describe(TRIGGERS, view)}`);
    s.push(`## Conditions (op: is/not for flags; eq ne lt le gt ge for numbers; inactive/active/done for quests)\n${describe(CONDITIONS, view)}`);
    s.push(`## Actions\n${describe(ACTIONS, view)}`);
  }
  if (want("look")) {
    s.push(`## Render treatments\n${describe(TREATMENTS, view)}`);
    s.push(`## UI themes\n${describe(UI_THEMES, view)}`);
    s.push(`## Music moods\n${describe(MUSIC_MOODS, view)}`);
    s.push(`## Sound kits\n${describe(SFX_KITS, view)}`);
    s.push(`## Region palettes\n${PALETTES.map((p) => `- ${p.id}: ${p.desc}`).join("\n")}`);
  }
  const text = s.join("\n\n");
  memo.set(key, text);
  return text;
}
