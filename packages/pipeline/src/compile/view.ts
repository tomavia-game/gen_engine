/**
 * Remapping vocabulary that is not valid for the game's view to the nearest
 * equivalent that is. Schemas already filter enums per view, but a brief can
 * flip the view after intake, and repairs or instructed-JSON fallbacks are not
 * enum-enforced.
 */
import {
  ABILITIES, AIM_MODES, BEATS, BIOMES, ELEMENTS, ENEMY_ARCHETYPES, LAYOUTS, OBJECT_TYPES, available,
  type VocabEntry, type View,
} from "@gen/spec";
import { slug } from "../util/text";

const LAYOUT_SWAP: Record<string, string> = {
  side_linear: "top_overworld",
  side_vertical: "top_dungeon",
  side_hub: "top_dungeon",
  side_arena: "top_arena",
  top_dungeon: "side_hub",
  top_overworld: "side_linear",
  top_arena: "side_arena",
  top_chambers: "side_linear",
  top_town: "side_linear",
};

const BEAT_SWAP: Record<string, string> = {
  platforming: "hazards",
  vertical: "maze",
  moving_platforms: "hazards",
  gauntlet: "combat_room",
  combat_room: "gauntlet",
  maze: "platforming",
  choice: "treasure",
};

const OBJECT_SWAP: Record<string, string> = {
  crusher: "flame_jet",
  moving_platform: "",
  falling_platform: "",
  ladder: "",
};

const ok = (table: Record<string, VocabEntry>, id: string, view?: View) => available(table, view).includes(id);

/** Value if valid in the table (and view), else the fallback. */
export function vocab<T extends Record<string, VocabEntry>>(table: T, value: unknown, fallback: keyof T & string, view?: View): keyof T & string {
  const v = slug(value, "");
  return ok(table, v, view) ? (v as keyof T & string) : fallback;
}

export function layoutFor(view: View, value: unknown, fallback: string): string {
  const v = slug(value, "");
  if (ok(LAYOUTS, v, view)) return v;
  const swapped = LAYOUT_SWAP[v];
  if (swapped && ok(LAYOUTS, swapped, view)) return swapped;
  return fallback;
}

export function beatFor(view: View, value: unknown): string {
  const v = slug(value, "");
  if (ok(BEATS, v, view)) return v;
  const swapped = BEAT_SWAP[v];
  return swapped && ok(BEATS, swapped, view) ? swapped : "";
}

export function objectTypeFor(view: View, value: unknown): string {
  const v = slug(value, "");
  if (ok(OBJECT_TYPES, v, view)) return v;
  const swapped = OBJECT_SWAP[v];
  return swapped && ok(OBJECT_TYPES, swapped, view) ? swapped : "";
}

export function abilityFor(view: View, value: unknown): string {
  const v = slug(value, "");
  return ok(ABILITIES, v, view) ? v : "";
}

export function aimFor(view: View, value: unknown): string {
  const v = slug(value, "");
  return ok(AIM_MODES, v, view) ? v : "facing";
}

/** Membership test that accepts any string (vocab tables are typed by their keys). */
export function isIn(table: Record<string, VocabEntry>, value: unknown, view?: View): boolean {
  return (available(table, view) as string[]).includes(String(value ?? ""));
}

export const biomeFor =(value: unknown) => vocab(BIOMES, value, "forest");
export const elementFor = (value: unknown) => vocab(ELEMENTS, value, "none");
export const archetypeFor = (view: View, value: unknown) => vocab(ENEMY_ARCHETYPES, value, "chaser", view);
