/**
 * How close a published game is to the one being made, and which cards are close enough to use.
 *
 * Hard rules first: a different kind (regional or open) or view scores 0, and a card made
 * with the creator's 18+ confirmation scores 0 for a request without it. Then:
 *   with an embedding on both sides  0.55 * cosine' + 0.30 * axes + 0.15 * keywords
 *   otherwise (offline)              0.65 * axes + 0.35 * keywords
 * Below `useAt` nothing from a card is used: a bad reuse costs more than none.
 * Every number lives in REFERENCE_TUNING; prompts never see them.
 */
import type { ReferenceCard } from "@gen/spec";
import { stem } from "./keywords";

export { stem };

/**
 * The one table of numbers for references.
 *
 * cosine: text-embedding-3-small puts unrelated short texts at about 0.2 to 0.4, and concept
 * lines share a template ("regional game seen from the side; genre ...; combat ..."), which
 * lifts every pair. Measured 2026-12-14 (256 dimensions) on the four fixtures' back-filled
 * concept lines and six requests (the queries in similarity.test.ts): close games 0.855 to 0.906
 * (emberwake ~ knight platformer 0.904, lanternfox ~ fox-lantern adventure 0.906, saltmarrow ~
 * crime city 0.855, sundered vale ~ survival 0.867); a dungeon crawler vs lanternfox 0.858 (a
 * neighbour); different genre, same view 0.73 to 0.78 (emberwake ~ run-and-gun 0.775, city ~
 * survival world 0.730); different view 0.52 to 0.80. So cosine' = (cos - 0.72) / 0.18, clamped:
 * the template floor maps to 0 and a close game to about 0.75 to 1. With it the embedded score
 * was 0.69 to 0.85 for the close pairs, 0.56 for the dungeon neighbour and at most 0.26 for the rest.
 *
 * useAt 0.62, offline (similarity.test.ts, cards built with the request and axes): close pairs
 * 0.70 to 0.93 (emberwake 0.875, lanternfox 0.701, saltmarrow 0.93, sundered vale 0.924); the
 * dungeon neighbour 0.31, run-and-gun vs emberwake 0.115, the two open worlds 0.199, a request
 * of the other family 0.19 to 0.20. Back-filled cards (no request: keywords from look tags)
 * score lower offline (0.53 to 0.67 for the close requests), so an old game is used offline
 * only when its axes all agree; with its embedding it passes like a new one.
 */
export const REFERENCE_TUNING = {
  useAt: 0.62,
  maxCards: 3,
  weights: {
    embedded: { cosine: 0.55, axes: 0.3, keywords: 0.15 },
    offline: { axes: 0.65, keywords: 0.35 },
    /** Axis agreement, by weight. `family` counts only for open worlds; `secondary` gives part credit to a genre the other side has as its second. */
    axes: { family: 0.15, genre: 0.35, combat: 0.2, structure: 0.15, progression: 0.1, tone: 0.05 } as Record<string, number>,
    secondaryGenre: 0.5,
    /** Part credit for neighbouring options of one axis (either order). */
    related: 0.5,
  },
  /** Options close enough on their axis to earn `weights.related`. */
  related: {
    combat: [["mixed", "close"], ["mixed", "ranged"], ["ranged", "hands_free"]],
    structure: [["connected", "town_and_dungeons"], ["stages", "connected"], ["arena", "runs"]],
    progression: [["abilities", "collection"], ["gear", "level_ups"]],
    tone: [["mysterious", "spooky"], ["heroic", "playful"], ["cozy", "playful"], ["intense", "retro_scifi"], ["bittersweet", "mysterious"]],
  } as Record<string, readonly (readonly [string, string])[]>,
  cosine: { floor: 0.72, span: 0.18 },
  /**
   * The subject gate (code review 2, item 2). Axes are the design sheet's answers: two games with the same
   * answers and nothing else in common (a robot in a clock tower, a knight on an ice mountain) scored 0.65
   * offline and 0.86 with embeddings, both over `useAt`, because the concept line that is embedded is mostly
   * the axes. Measured 2026-12-14 on six action-platformer requests with identical axes: the two requests
   * about the same subject had keyword overlap 0.64 and raw cosine 0.975; the fourteen pairs about different
   * subjects had keyword overlap 0.00 to 0.19 and raw cosine 0.837 to 0.915. So a card counts as the same
   * subject only with keyword overlap of at least `keywords`, or (both embedded) raw cosine of at least
   * `cosineRaw`; otherwise its score is held `below` under `useAt`, so nothing of it is reused (its names are
   * still avoided: that bar is lower). A card whose keywords are look tags (`what.subject` "look":
   * raw cosine 0.855 to 0.906 against a close request) does not pass. A card built from a bundle alone now
   * takes its keywords from the game's own fantasy line, tagline and synopsis (`what.subject` "text",
   * card.ts): measured 2026-12-14 on the eight published games, two paraphrased requests reached keyword
   * overlap 0.39 and 0.30 against such cards (scores 0.83 and 0.84), while no pair of the eight games passed
   * the gate against each other (every pair 0.60 or under).
   */
  subject: { keywords: 0.25, cosineRaw: 0.94, below: 0.02 },
  /**
   * Ranking only (never the threshold): among cards that are close enough, a game people finished moves up and
   * one they left moves down, by at most half of `spread` of score (finishedPct 100 and 0). Cards without play data are unmoved.
   */
  people: { spread: 0.08 },
  /** A proven piece of art is offered for an entity only when its look tags overlap at least this much (lookMatch). */
  lookMatch: 0.34,
  /** Most entries a pack carries of each kind, closest card first. */
  packCaps: { art: 40, world: 80, sprites: 8, enemies: 12, bosses: 4, regions: 8 },
} as const;

export interface ReferenceQuery {
  what: ReferenceCard["what"];
  mature: boolean;
}

/* -------------------------------------------------------------- pieces */

const LOOK_STOP = new Set(["the", "and", "with", "of", "a", "an", "in", "on", "for", "its", "his", "her", "their", "from", "into", "that"]);

function tokenSet(s: string): Set<string> {
  return new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !LOOK_STOP.has(t)).map(stem));
}

/** Dice overlap of two sets: 2|A and B| / (|A| + |B|), 0 when either is empty. */
function dice(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return (2 * n) / (a.size + b.size);
}

/** Token overlap of two look-tag strings, 0..1. */
export function lookMatch(a: string, b: string): number {
  return dice(tokenSet(a), tokenSet(b));
}

/** Keyword overlap, 0..1, after light stemming. */
export function keywordScore(a: string[], b: string[]): number {
  return dice(new Set(a.map(stem)), new Set(b.map(stem)));
}

/** Weighted share of matching axes, over the axes both sides have (family only for open worlds). */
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

/** Plain cosine of two vectors (0 when they cannot be compared). */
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

/** Cosine of two vectors, rescaled (REFERENCE_TUNING.cosine) and clamped to 0..1. */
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

/** Kind, view and the mature rule: may this card be used for this query at all? */
export function admissible(query: ReferenceQuery, card: ReferenceCard): boolean {
  if (card.mature && !query.mature) return false;
  return query.what.kind === card.what.kind && query.what.view === card.what.view;
}

/* --------------------------------------------------------------- score */

/** How close a card is to the query, 0..1. */
export function similarity(query: ReferenceQuery, card: ReferenceCard): number {
  if (!admissible(query, card)) return 0;
  const axes = axesScore(query.what, card.what);
  const kw = keywordScore(query.what.keywords, card.what.keywords);
  const qe = query.what.embedding;
  const ce = card.what.embedding;
  const embedded = !!(qe && ce && qe.model === ce.model && qe.vector.length === ce.vector.length);
  // Same subject, not only the same kind of game: equal sheet answers alone must never be enough.
  // A card that says its keywords are look tags (`what.subject` "look") knows nothing of its game's subject:
  // it never passes, whatever overlaps.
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

/**
 * The cards close enough to use: at or above `useAt`, best first, at most `maxCards`.
 * Ties: verified games first, then fewer repair rounds, then gameId.
 */
/** How much a card moves in the ranking for how people fared in its game; 0 without play data. */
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
