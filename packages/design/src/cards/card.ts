import type { GenreId } from "../genre_ids";

export type CardView = "side" | "top" | "any";

export interface PatternCard {
  id: string;
  title: string;
  learnedFrom: string[];
  genres: GenreId[];
  tags: string[];
  view: CardView;
  principle: string;
  apply: string;
  avoid: string;
  ids: string[];
}

const ID_IN_TICKS = /`([a-z][a-z0-9_]*)`/g;

export function idsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(ID_IN_TICKS)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

export function card(c: Omit<PatternCard, "ids">): PatternCard {
  return { ...c, ids: idsIn(c.apply) };
}
