/**
 * Adapter over @gen/design's pattern cards, genre recipes and protected names
 * (being written on v1-design). Uses the real exports when present and a small
 * local fallback otherwise, so the pipeline runs before that branch merges.
 */
import * as design from "@gen/design";
import type { View } from "@gen/spec";
import { FALLBACK_CARDS, FALLBACK_RECIPES, FALLBACK_PROTECTED } from "./design-fallback";

export interface PatternCard {
  id: string;
  title: string;
  learnedFrom: string;
  genres: string[];
  tags: string[];
  principle: string;
  apply: string;
  avoid: string;
}

const mod = design as unknown as Record<string, unknown>;

export function patternCards(): PatternCard[] {
  const real = mod.PATTERN_CARDS;
  return Array.isArray(real) && real.length ? (real as PatternCard[]) : FALLBACK_CARDS;
}

/** The n most relevant cards for a game. */
export function selectCards(q: { view: View; genres: string[]; tags: string[] }, n: number): PatternCard[] {
  const real = mod.selectPatternCards;
  if (typeof real === "function") {
    try {
      const out = (real as (q: unknown, n: number) => PatternCard[])(q, n);
      if (Array.isArray(out) && out.length) return out.slice(0, n);
    } catch {
      /* fall back */
    }
  }
  const tags = new Set(q.tags);
  const genres = new Set(q.genres);
  return patternCards()
    .map((c) => ({ c, s: c.genres.filter((g) => genres.has(g)).length * 3 + c.tags.filter((t) => tags.has(t) || t === q.view).length }))
    .sort((a, b) => b.s - a.s || a.c.id.localeCompare(b.c.id))
    .slice(0, n)
    .map((x) => x.c);
}

/** Genre recipe as prompt text. Accepts either a string or an object recipe from @gen/design. */
export function genreRecipe(genre: string): string {
  const real = mod.GENRE_RECIPES as Record<string, unknown> | unknown[] | undefined;
  let r: unknown;
  if (Array.isArray(real)) r = real.find((x) => (x as { id?: string; genre?: string }).id === genre || (x as { genre?: string }).genre === genre);
  else if (real && typeof real === "object") r = real[genre];
  if (r) return typeof r === "string" ? r : formatRecipe(r as Record<string, unknown>);
  return FALLBACK_RECIPES[genre] ?? FALLBACK_RECIPES.adventure!;
}

function formatRecipe(r: Record<string, unknown>): string {
  return Object.entries(r)
    .filter(([k]) => k !== "id" && k !== "genre")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join("\n");
}

/** Names of existing games, characters or franchises found in text. */
export function findProtected(text: string): string[] {
  const real = mod.findProtectedNames;
  if (typeof real === "function") {
    try {
      const out = (real as (t: string) => string[])(text);
      if (Array.isArray(out)) return out;
    } catch {
      /* fall back */
    }
  }
  return findInList(text, Array.isArray(mod.PROTECTED_NAMES) ? (mod.PROTECTED_NAMES as string[]) : FALLBACK_PROTECTED);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cache = new Map<string[], RegExp>();

export function findInList(text: string, names: string[]): string[] {
  let re = cache.get(names);
  if (!re) {
    const alts = [...names].sort((a, b) => b.length - a.length).map((n) => escape(n).replace(/\\?[\s-]+/g, "[\\s-]?"));
    re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts.join("|")})(?![\\p{L}\\p{N}])`, "giu");
    cache.set(names, re);
  }
  const hits = new Set<string>();
  for (const m of text.matchAll(re)) hits.add(m[0]);
  return [...hits];
}
