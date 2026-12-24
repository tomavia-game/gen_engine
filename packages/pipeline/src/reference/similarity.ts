import type { ReferenceCard } from "@gen/spec";
import { stem } from "./keywords";

export { stem };

export const REFERENCE_TUNING = {
  useAt: 0.62,
  maxCards: 3,
  weights: {
    embedded: { cosine: 0.55, axes: 0.3, keywords: 0.15 },
    offline: { axes: 0.65, keywords: 0.35 },
    axes: { family: 0.15, genre: 0.35, combat: 0.2, structure: 0.15, progression: 0.1, tone: 0.05 } as Record<string, number>,
    secondaryGenre: 0.5,
    related: 0.5,
  },
  related: {
    combat: [["mixed", "close"], ["mixed", "ranged"], ["ranged", "hands_free"]],
    structure: [["connected", "town_and_dungeons"], ["stages", "connected"], ["arena", "runs"]],
    progression: [["abilities", "collection"], ["gear", "level_ups"]],
    tone: [["mysterious", "spooky"], ["heroic", "playful"], ["cozy", "playful"], ["intense", "retro_scifi"], ["bittersweet", "mysterious"]],
  } as Record<string, readonly (readonly [string, string])[]>,
  cosine: { floor: 0.72, span: 0.18 },
  subject: { keywords: 0.25, cosineRaw: 0.94, below: 0.02 },
  people: { spread: 0.08 },
  lookMatch: 0.34,
  packCaps: { art: 40, world: 80, sprites: 8, enemies: 12, bosses: 4, regions: 8 },
} as const;

export interface ReferenceQuery {
  what: ReferenceCard["what"];
  mature: boolean;
}

const LOOK_STOP = new Set(["the", "and", "with", "of", "a", "an", "in", "on", "for", "its", "his", "her", "their", "from", "into", "that"]);

function tokenSet(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !LOOK_STOP.has(t)).map(stem));
}

function dice(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return (2 * n) / (a.size + b.size);
}

export function lookMatch(a: string, b: string): number {
  return dice(tokenSet(a), tokenSet(b));
}

export function keywordScore(a: string[], b: string[]): number {
  return dice(new Set(a.map(stem)), new Set(b.map(stem)));
}

export function axesScore(q: ReferenceCard["what"], c: ReferenceCard["what"]): number {
  const w = REFERENCE_TUNING.weights.axes;
  let total = 0;
  let got = 0;
  for (const [axis, weight] of Object.entries(w)) {
    if (axis === "family") {
      if (q.kind !== "open") continue;
      total += weight;
      if (q.family === c.family) got += weight;
      continue;
    }
    const a = q.axes[axis];
    const b = c.axes[axis];
    if (!a || !b) continue;
    total += weight;
    if (a === b) got += weight;
    else if (axis === "genre" && (a === c.axes.secondary || b === q.axes.secondary)) got += weight * REFERENCE_TUNING.weights.secondaryGenre;
    else if ((REFERENCE_TUNING.related[axis] ?? []).some(([x, y]) => (x === a && y === b) || (x === b && y === a))) got += weight * REFERENCE_TUNING.weights.related;
  }
  return total ? got / total : 0;
}

export function cosineRaw(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function cosineScore(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (!na || !nb) return 0;
  const cos = dot / Math.sqrt(na * nb);
  const { floor, span } = REFERENCE_TUNING.cosine;
  return Math.min(1, Math.max(0, (cos - floor) / span));
}

export function admissible(query: ReferenceQuery, card: ReferenceCard): boolean {
  if (card.mature && !query.mature) return false;
  return query.what.kind === card.what.kind && query.what.view === card.what.view;
}

export function similarity(query: ReferenceQuery, card: ReferenceCard): number {
  if (!admissible(query, card)) return 0;
  const axes = axesScore(query.what, card.what);
  const kw = keywordScore(query.what.keywords, card.what.keywords);
  const qe = query.what.embedding;
  const ce = card.what.embedding;
  const embedded = !!(qe && ce && qe.model === ce.model && qe.vector.length === ce.vector.length);
  const subject = card.what.subject !== "look" && (kw >= REFERENCE_TUNING.subject.keywords || (embedded && cosineRaw(qe!.vector, ce!.vector) >= REFERENCE_TUNING.subject.cosineRaw));
  const cap = (score: number) => round3(subject ? score : Math.min(score, REFERENCE_TUNING.useAt - REFERENCE_TUNING.subject.below));
  if (embedded) {
    const w = REFERENCE_TUNING.weights.embedded;
    return cap(w.cosine * cosineScore(qe!.vector, ce!.vector) + w.axes * axes + w.keywords * kw);
  }
  const w = REFERENCE_TUNING.weights.offline;
  return cap(w.axes * axes + w.keywords * kw);
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;

export function peopleBonus(card: ReferenceCard): number {
  const p = card.outcome.people;
  return p ? (Math.min(100, Math.max(0, p.finishedPct)) / 100 - 0.5) * REFERENCE_TUNING.people.spread : 0;
}

export function closest(query: ReferenceQuery, cards: ReferenceCard[]): { card: ReferenceCard; score: number }[] {
  const rank = (x: { card: ReferenceCard; score: number }) => x.score + peopleBonus(x.card);
  return cards
    .map((card) => ({ card, score: similarity(query, card) }))
    .filter((x) => x.score >= REFERENCE_TUNING.useAt)
    .sort((a, b) =>
      rank(b) - rank(a)
      || Number(b.card.outcome.verified) - Number(a.card.outcome.verified)
      || a.card.outcome.repairRounds - b.card.outcome.repairRounds
      || (a.card.gameId < b.card.gameId ? -1 : a.card.gameId > b.card.gameId ? 1 : 0))
    .slice(0, REFERENCE_TUNING.maxCards);
}
