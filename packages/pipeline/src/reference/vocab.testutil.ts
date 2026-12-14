/**
 * Test helper: every id a card or pack may hold as a bare value: the vocabulary tables of
 * @gen/spec, the onboarding axis options, genre ids, palettes, gameplay element ids and the
 * small enums of the card type itself.
 */
import * as spec from "@gen/spec";
import { BEHAVIOR_ELEMENTS, GENRES, ONBOARDING_AXES, PALETTE_IDS } from "@gen/design";

export function allVocab(): Set<string> {
  const out = new Set<string>();
  for (const value of Object.values(spec as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      for (const x of value) if (typeof x === "string") out.add(x);
    } else if (value && typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>);
      if (entries.length && entries.every(([, e]) => !!e && typeof e === "object" && typeof (e as { desc?: unknown }).desc === "string")) for (const [k] of entries) out.add(k);
    }
  }
  for (const a of ONBOARDING_AXES) for (const o of a.options) out.add(o.id);
  for (const g of GENRES) out.add(g);
  for (const p of PALETTE_IDS) out.add(p);
  for (const e of BEHAVIOR_ELEMENTS) out.add(e.id);
  for (const x of [
    "", "S", "M", "L", "none", "river", "lake", "coast", "regional", "open", "side", "top", "2d", "3d", "player", "enemy", "boss", "npc", "item",
    "weapon", "object", "vehicle", "creature", "ped", "proven", "simplified", "cut", "station", "hearts", "bar", "character", "projectile",
    "prop", "texture", "backdrop", "cap", "right", "front", "generated", "low", "mid", "high", "hp", "damage",
    // ReferenceOpen.systems: short ids assembled by card.ts.
    "explore", "life", "companions", "needs", "story", "acts", "endings", "jobs", "properties", "creatures", "vehicles", "factions",
    "wanted", "arsenal", "blocks", "crafting", "nights",
  ]) out.add(x);
  return out;
}
