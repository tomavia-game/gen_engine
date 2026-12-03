/**
 * Retrieval and prompt text for behaviour elements, in the spirit of
 * `selectPatternCards`: a deterministic shortlist for one game.
 */
import type { View } from "@gen/spec";
import { BEHAVIOR_ELEMENTS } from "./behaviors.gen";
import { MINION_REF, type BehaviorElement } from "./element";

export interface ElementQuery {
  view: View;
  /** The archetypes of the game's enemies: an element is offered only if it may go on one of them. */
  archetypes: readonly string[];
  /** Genre ids of the game (primary first). */
  genres: readonly string[];
  /** Other wanted tags ("dark", "ambush", the prompt's own tags). */
  tags: readonly string[];
  /** False when the game has no second enemy to serve as a minion: elements that need one are skipped. */
  minion?: boolean;
}

const BY_ID = new Map(BEHAVIOR_ELEMENTS.map((e) => [e.id, e]));
export const behaviorElementById = (id: string): BehaviorElement | undefined => BY_ID.get(id);

/**
 * The n elements that suit a game best. Never one for the other view or for
 * archetypes the game does not have. Archetype matches count most (an element
 * that fits several of the game's enemies is easier to place), then genre and
 * tag matches; ties keep library order. Deterministic.
 */
export function selectBehaviorElements(query: ElementQuery, n: number, library: readonly BehaviorElement[] = BEHAVIOR_ELEMENTS): BehaviorElement[] {
  const arch = new Set(query.archetypes);
  const wanted = new Set([...query.genres, ...query.tags]);
  return library
    .map((e, i) => {
      if (!e.views.includes(query.view)) return null;
      if (query.minion === false && e.needs.includes("minion")) return null;
      // In a lit level everything counts as lit, so an element that reads light only makes sense in a dark game.
      if (readsLight(e) && !query.tags.includes("dark")) return null;
      const a = e.archetypes.filter((x) => arch.has(x)).length;
      if (!a) return null;
      const t = e.tags.filter((x) => wanted.has(x)).length;
      return { e, i, score: 3 * Math.min(a, 2) + 2 * Math.min(t, 3) };
    })
    .filter((x): x is { e: BehaviorElement; i: number; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, Math.max(0, n))
    .map((x) => x.e);
}

/** One element as a prompt line: id, title, what it does and how it is beaten, where it goes. */
export function elementForPrompt(e: BehaviorElement): string {
  const needs = e.needs.includes("minion") ? " Needs a minion: the enemy's own minion, or the engine picks the game's smallest enemy." : "";
  return `- ${e.id} (${e.title}): ${e.summary} Goes on: ${e.archetypes.join(", ")}.${needs}`;
}

/** Whether an element changes state on light or darkness (meaningful only in dark levels). */
export const readsLight = (e: BehaviorElement): boolean =>
  e.behavior.states.some((s) => s.transitions.some((t) => t.when === "in_light" || t.when === "in_dark"));

/** Whether a behaviour step reference is the element's minion placeholder. */
export const isMinionRef = (ref: string): boolean => ref === MINION_REF;
