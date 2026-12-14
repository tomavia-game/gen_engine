/**
 * The onboarding axes a reference card records (`what.axes`): axis id to option id.
 *
 * From a run they come from `run.axes` (axesRecord). For a game made before cards existed
 * (the back-fill) they are read off the spec as far as the spec shows them (inferAxes);
 * what cannot be read (narrative, most moods) is left out rather than guessed.
 * Only option ids go in: the free-text tone and every other prose field never do.
 */
import { GENRE_RECIPES, OPEN_GENRES } from "@gen/design";
import type { GameSpec } from "@gen/spec";
import type { Axes } from "../authoring/axes";

/** Keys a card's axes may hold. `tone` is the mood option id (Axes.mood), never the free-text tone. */
export const CARD_AXIS_KEYS = ["view", "genre", "secondary", "combat", "structure", "progression", "narrative", "tone", "length", "difficulty", "camera", "size"] as const;

const ID = /^[a-z0-9_]{1,32}$/;
const UPPER_ID = /^[A-Za-z0-9_]{1,32}$/;

/** Keep the known keys whose value looks like an option id; drop everything else (free text, booleans). */
export function cleanAxes(axes: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!axes) return out;
  for (const k of CARD_AXIS_KEYS) {
    const v = axes[k];
    if (typeof v !== "string" || !v) continue;
    // World size is "S" | "M" | "L"; every other option id is lower_snake_case.
    if (k === "size" ? UPPER_ID.test(v) : ID.test(v)) out[k] = v;
  }
  return out;
}

/** The string-valued axes of a run, under the card's keys (mood becomes `tone`). */
export function axesRecord(a: Axes): Record<string, string> {
  return cleanAxes({
    view: a.view, genre: a.genre, secondary: a.secondaryGenre, combat: a.combat, structure: a.structure, progression: a.progression,
    narrative: a.narrative, tone: a.mood, length: a.length, difficulty: a.difficulty, camera: a.camera, size: a.size,
  });
}

const MELEE = /^melee_/;
const RANGED = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang"]);
const AUTO = new Set(["auto_shot", "orbit", "aura"]);

function combatOf(spec: GameSpec): string {
  const ids = [spec.player.primary, spec.player.secondary, spec.player.special].filter(Boolean);
  const kinds = ids.map((id) => spec.weapons.find((w) => w.id === id)?.kind).filter((k): k is NonNullable<typeof k> => !!k && k !== "none");
  if (!kinds.length) return "none";
  if (kinds.some((k) => AUTO.has(k))) return "hands_free";
  const melee = kinds.some((k) => MELEE.test(k));
  const ranged = kinds.some((k) => RANGED.has(k));
  return melee && ranged ? "mixed" : ranged ? "ranged" : "close";
}

function progressionOf(spec: GameSpec): string {
  if (spec.progression.xp) return "level_ups";
  if (spec.npcs.some((n) => n.shop.length)) return "gear";
  const earned = spec.items.some((i) => i.kind === "ability");
  if (earned) return "abilities";
  return spec.quests.length ? "story" : "";
}

function structureOf(spec: GameSpec): string {
  if (spec.open) return "open_world";
  if (spec.lose.death === "permadeath") return "runs";
  const waves = spec.regions.some((r) => r.waves);
  if (waves && spec.regions.length <= 2) return "arena";
  return spec.meta.view === "side" ? "stages" : spec.regions.some((r) => r.layout === "top_town") ? "town_and_dungeons" : "connected";
}

/** The regional genre whose example plan shares most layouts with the spec's regions (first in recipe order on a tie). */
function regionalGenre(spec: GameSpec): string {
  const used = new Set(spec.regions.map((r) => r.layout));
  let best = "";
  let bestScore = -1;
  for (const r of GENRE_RECIPES) {
    if (Object.hasOwn(OPEN_GENRES, r.id) || (r.view !== "any" && r.view !== spec.meta.view)) continue;
    const plan = new Set(r.regions.plan.map((p) => p.layout));
    let score = 0;
    for (const l of plan) if (used.has(l)) score++;
    score = score / Math.max(1, plan.size);
    if (spec.progression.xp && /survivor|roguelite/.test(r.id)) score += 0.5;
    if (spec.lose.death === "permadeath" && r.id === "roguelite_chambers") score += 0.5;
    if (score > bestScore) [best, bestScore] = [r.id, score];
  }
  return best;
}

const FAMILY_GENRE: Record<string, [string, string]> = {
  city: ["city_sandbox", ""], survival: ["survival_sandbox", ""], core: ["open_adventure", ""], both: ["city_sandbox", "survival_sandbox"],
};

/** Mood option from the look, where the UI theme says it plainly. */
const THEME_MOOD: Record<string, string> = { spooky: "spooky", cozy: "cozy", neon: "retro_scifi" };

/**
 * What a spec shows of its axes, for a game with no stored axes. Leaves out what the spec
 * cannot tell (narrative, and the mood unless the UI theme says it).
 */
export function inferAxes(spec: GameSpec): Record<string, string> {
  const [genre, secondary] = spec.open ? FAMILY_GENRE[spec.open.family] ?? ["open_adventure", ""] : [regionalGenre(spec), ""];
  const m = spec.meta.minutes;
  return cleanAxes({
    view: spec.meta.view, genre, secondary, combat: combatOf(spec), structure: structureOf(spec), progression: progressionOf(spec),
    tone: THEME_MOOD[spec.look.uiTheme], length: spec.open ? "" : m <= 8 ? "quick" : m <= 15 ? "standard" : "long",
    difficulty: spec.meta.difficulty, camera: spec.open ? spec.meta.camera ?? "overhead" : "", size: spec.open?.size,
  });
}
