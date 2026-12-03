/**
 * What the encounters stage is shown when elements are on: a shortlist of
 * library behaviours that suit this game, and one stable instruction on how to
 * use one. It goes in the request's `context` part, so the stage's system
 * prompt and its schema do not change (no new authoring fields).
 */
import { elementForPrompt, isGenreId, selectBehaviorElements, type ElementQuery } from "@gen/design";
import type { Axes } from "../authoring/axes";
import type { BriefOut } from "../authoring/schemas";
import { archetypeFor } from "../compile/view";

/** Elements offered per game. */
export const ELEMENT_SHORTLIST = 6;
/** Elements a game may use. */
export const ELEMENTS_PER_GAME = 2;

export const ELEMENTS_INSTRUCTION = `# Signature behaviours from the library
The behaviours below were written for this engine and proven by its playtest bots: each keeps its enemy beatable and warns before every attack, so they are safe to use. This replaces the advice to leave behaviors empty: give one or two enemies a behaviour from this list when one fits the enemy's concept, and leave behaviors empty only when none fits. To give an enemy one, add a behaviors entry with id set to the behaviour's id exactly, enemy set to that enemy's id, and states left empty ([]); the engine fills in the states. Use at most ${ELEMENTS_PER_GAME}, each on a different enemy whose archetype the behaviour lists (a later, tougher enemy is a good choice); the other enemies keep their plain archetype. Do not write your own states for that enemy.`;

/** The query for a game: its view, its enemies' archetypes, genre and tags. */
export function elementQuery(axes: Axes, brief: Partial<BriefOut>): ElementQuery {
  const enemies = Array.isArray(brief.enemies) ? brief.enemies : [];
  const archetypes = [...new Set(enemies.map((e) => archetypeFor(axes.view, e?.archetype)))];
  const genres = [axes.genre, axes.secondaryGenre].filter((g): g is NonNullable<typeof g> => !!g && isGenreId(g));
  const dark = (Array.isArray(brief.regions) ? brief.regions : []).some((r) => /dark|night|cave|crypt|tomb|mine/i.test(`${r?.biome ?? ""} ${r?.name ?? ""}`));
  return { view: axes.view, archetypes, genres, tags: [...axes.tags.map((t) => t.toLowerCase()), ...(dark ? ["dark"] : [])], minion: enemies.length > 1 };
}

/** The context block for the encounters stage, or "" when no element suits this game. */
export function encountersElements(axes: Axes, brief: Partial<BriefOut>): string {
  const picks = selectBehaviorElements(elementQuery(axes, brief), ELEMENT_SHORTLIST);
  if (!picks.length) return "";
  return `${ELEMENTS_INSTRUCTION}\n\n${picks.map(elementForPrompt).join("\n")}`;
}
