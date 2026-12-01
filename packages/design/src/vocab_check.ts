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
  BLOCK_KINDS, DISTRICT_STYLES, FACTION_KINDS, MISSION_FAILS, POI_KINDS, TOOL_KINDS, VEHICLE_KINDS,
  type VocabEntry, type View,
} from "@gen/spec";
import { isOpenVocab } from "./open";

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
  // Open-world tables: used only by open worlds (see open.ts).
  vehicleKinds: VEHICLE_KINDS,
  factionKinds: FACTION_KINDS,
  poiKinds: POI_KINDS,
  districtStyles: DISTRICT_STYLES,
  blockKinds: BLOCK_KINDS,
  toolKinds: TOOL_KINDS,
  missionFails: MISSION_FAILS,
};

const usable = (e: VocabEntry, view?: View) => e.enabled !== false && (!view || !e.views || e.views.includes(view));
/**
 * Usable in the game kind: open-world design data may use open-world vocabulary
 * valid in the view (enabled or not); other design data may not use it at all.
 */
const usableIn = (t: Readonly<Record<string, VocabEntry>>, id: string, view: View | undefined, open: boolean) =>
  open ? usable(t[id]!, view) || (isOpenVocab(t, id) && (!view || !t[id]!.views || t[id]!.views!.includes(view))) : usable(t[id]!, view) && !isOpenVocab(t, id);

/** Tables that define this id (enabled entries only). */
export function tablesWith(id: string): string[] {
  return Object.entries(VOCAB_TABLES)
    .filter(([, t]) => Object.hasOwn(t, id) && t[id]!.enabled !== false)
    .map(([k]) => k);
}

/**
 * True if some table defines `id` and allows it in `view` (any view when omitted).
 * `open` also accepts open-world vocabulary that is not enabled yet, for open-world design data.
 */
export function isVocabId(id: string, view?: View, open = false): boolean {
  return Object.values(VOCAB_TABLES).some((t) => Object.hasOwn(t, id) && usableIn(t, id, view, open));
}

/** True if a specific table defines `id` and allows it in `view` (`open`: see isVocabId). */
export function inTable(table: keyof typeof VOCAB_TABLES, id: string, view?: View, open = false): boolean {
  const t = VOCAB_TABLES[table]!;
  return Object.hasOwn(t, id) && usableIn(t, id, view, open);
}
