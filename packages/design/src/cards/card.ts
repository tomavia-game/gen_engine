/**
 * The pattern card shape and the helper card files use to declare cards.
 *
 * A card is one design lesson: a principle that makes well-loved games feel
 * good, and concrete instructions for applying it with this engine's
 * vocabulary. `learnedFrom` is attribution for where the lesson is commonly
 * observed. It is internal: it never goes into a prompt, and nothing on a card
 * describes a source game's names, characters, story, levels or look. Cards
 * teach mechanics, structure and feel only.
 *
 * Writing convention: every vocabulary id in `apply` is wrapped in backticks.
 * `ids` is derived from those, and tests check each one against the vocab
 * tables and the card's view.
 */
import type { GenreId } from "../genre_ids";

export type CardView = "side" | "top" | "any";

export interface PatternCard {
  /** lower_snake_case, unique. */
  id: string;
  title: string;
  /** Reference games this lesson is associated with. Internal attribution only. */
  learnedFrom: string[];
  /** Genre recipe ids this card serves. */
  genres: GenreId[];
  /** Free retrieval tags: "boss", "pacing", "onboarding", "game_feel", "economy", ... */
  tags: string[];
  view: CardView;
  /** What the idea is and why it feels good. Two to four sentences. */
  principle: string;
  /** Concrete instructions in this engine's vocabulary. Vocab ids in backticks. */
  apply: string;
  /** The common way this goes wrong. */
  avoid: string;
  /** Every vocabulary id mentioned in `apply`. */
  ids: string[];
}

const ID_IN_TICKS = /`([a-z][a-z0-9_]*)`/g;

/** Vocabulary ids written in backticks in a text, in first-seen order. */
export function idsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(ID_IN_TICKS)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

export function card(c: Omit<PatternCard, "ids">): PatternCard {
  return { ...c, ids: idsIn(c.apply) };
}
