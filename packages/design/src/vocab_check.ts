/**
 * Lookups over the engine vocabulary for validating design data.
 *
 * Ids are shared across tables (`dash` is an ability, `spikes` is both a boss
 * pattern and an object type), so a bare id is valid for a view when at least
 * one table that defines it allows that view.
 */
import {
  ABILITIES, ACTIONS, AIM_MODES, BEATS, BIOMES, BOSS_MOVEMENT, BOSS_PATTERNS, CONDITIONS, ELEMENTS,
  EMOTES, ENEMY_ARCHETYPES, GATE_KINDS, ITEM_KINDS, LAYOUTS, LIGHTING, MUSIC_MOODS, OBJECTIVES,
  OBJECT_TYPES, SFX_KITS, TREATMENTS, TRIGGERS, UI_THEMES, UPGRADE_STATS, WEAPON_KINDS, WEATHER,
  type VocabEntry, type View,
} from "@gen/spec";

export const VOCAB_TABLES: Readonly<Record<string, Readonly<Record<string, VocabEntry>>>> = {
  abilities: ABILITIES,
  weaponKinds: WEAPON_KINDS,
  aimModes: AIM_MODES,
  elements: ELEMENTS,
  enemyArchetypes: ENEMY_ARCHETYPES,
  bossPatterns: BOSS_PATTERNS,
  bossMovement: BOSS_MOVEMENT,
  biomes: BIOMES,
  layouts: LAYOUTS,
  beats: BEATS,
  lighting: LIGHTING,
  weather: WEATHER,
  objectTypes: OBJECT_TYPES,
  objectives: OBJECTIVES,
  triggers: TRIGGERS,
  conditions: CONDITIONS,
  actions: ACTIONS,
  gateKinds: GATE_KINDS,
  itemKinds: ITEM_KINDS,
  upgradeStats: UPGRADE_STATS,
  treatments: TREATMENTS,
  uiThemes: UI_THEMES,
  musicMoods: MUSIC_MOODS,
  sfxKits: SFX_KITS,
  emotes: Object.fromEntries(EMOTES.map((e) => [e, { desc: e }])),
};

const usable = (e: VocabEntry, view?: View) => e.enabled !== false && (!view || !e.views || e.views.includes(view));

/** Tables that define this id (enabled entries only). */
export function tablesWith(id: string): string[] {
  return Object.entries(VOCAB_TABLES)
    .filter(([, t]) => Object.hasOwn(t, id) && t[id]!.enabled !== false)
    .map(([k]) => k);
}

/** True if some table defines `id` and allows it in `view` (any view when omitted). */
export function isVocabId(id: string, view?: View): boolean {
  return Object.values(VOCAB_TABLES).some((t) => Object.hasOwn(t, id) && usable(t[id]!, view));
}

/** True if a specific table defines `id` and allows it in `view`. */
export function inTable(table: keyof typeof VOCAB_TABLES, id: string, view?: View): boolean {
  const t = VOCAB_TABLES[table]!;
  return Object.hasOwn(t, id) && usable(t[id]!, view);
}
