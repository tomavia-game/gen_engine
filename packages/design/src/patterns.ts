import { BOSS_CARDS } from "./cards/bosses";
import type { PatternCard } from "./cards/card";
import { COMBAT_CARDS } from "./cards/combat";
import { FEEL_CARDS } from "./cards/feel";
import { recipeFor } from "./genres";
import { LEVEL_CARDS } from "./cards/levels";
import { OPEN_CARDS } from "./cards/open";
import { isOpenGenre } from "./open";
import { RUN_CARDS } from "./cards/runs";
import { STORY_CARDS } from "./cards/story";

export type { CardView, PatternCard } from "./cards/card";
export { idsIn } from "./cards/card";

export const PATTERN_CARDS: readonly PatternCard[] = [
  ...FEEL_CARDS,
  ...COMBAT_CARDS,
  ...BOSS_CARDS,
  ...LEVEL_CARDS,
  ...RUN_CARDS,
  ...STORY_CARDS,
  ...OPEN_CARDS,
];

export const isOpenWorldCard = (c: PatternCard): boolean => c.genres.length > 0 && c.genres.every(isOpenGenre);

const BY_ID = new Map(PATTERN_CARDS.map((c) => [c.id, c]));
export const patternCardById = (id: string): PatternCard | undefined => BY_ID.get(id);

export const PATTERN_TAGS: readonly string[] = [...new Set(PATTERN_CARDS.flatMap((c) => c.tags))].sort();

export interface PatternQuery {
  view: "side" | "top";
  genres: string[];
  tags: string[];
}

const PRIMARY_TAG_CAP = 3;

export function selectPatternCards(query: PatternQuery, n: number): PatternCard[] {
  const genres = new Set(query.genres);
  const tags = new Set(query.tags);
  const curated = new Set(query.genres.flatMap((g) => recipeFor(g)?.cards ?? []));
  const openGame = query.genres.some(isOpenGenre);
  const scored = PATTERN_CARDS.map((c, i) => {
    if (c.view !== "any" && c.view !== query.view) return null;
    if (!openGame && isOpenWorldCard(c)) return null;
    const g = c.genres.filter((x) => genres.has(x)).length;
    const t = c.tags.filter((x) => tags.has(x)).length;
    const score =
      4 * Math.min(g, 2) + 2 * t + (curated.has(c.id) ? 3 : 0) + (c.tags.includes("core") ? 1 : 0) + (c.view === query.view ? 0.5 : 0);
    return { c, i, score };
  })
    .filter((x): x is { c: PatternCard; i: number; score: number } => x !== null)
    .sort((a, b) => b.score - a.score || a.i - b.i);

  const picked: PatternCard[] = [];
  const skipped: PatternCard[] = [];
  const perTag = new Map<string, number>();
  for (const { c } of scored) {
    if (picked.length >= n) break;
    const primary = c.tags[0] ?? "";
    const used = perTag.get(primary) ?? 0;
    if (used >= PRIMARY_TAG_CAP) {
      skipped.push(c);
      continue;
    }
    perTag.set(primary, used + 1);
    picked.push(c);
  }
  for (const c of skipped) {
    if (picked.length >= n) break;
    picked.push(c);
  }
  return picked;
}

export function cardForPrompt(c: PatternCard): string {
  return `### ${c.title}\n${c.principle}\nApply: ${c.apply}\nAvoid: ${c.avoid}`;
}

export function cardsForPrompt(cards: readonly PatternCard[]): string {
  return cards.map(cardForPrompt).join("\n\n");
}
