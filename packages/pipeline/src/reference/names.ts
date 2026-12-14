/**
 * Storylines are always new (design review 1, ruling 21): the names published games close to
 * this one already took, so the stages that name things can be told to avoid them, and the
 * names this game still shares with them after it is written.
 *
 * The names come from `ReferenceCard.taken` only. They are given to a model only as names to
 * avoid (context/stored.ts, the "names already used" block), never as examples, and never with
 * the game they came from. The mature rule holds through `admissible`: a card made with the
 * 18+ confirmation gives no names to a job made without it.
 *
 * Near for names is wider than near for reuse: reusing a set-up from a game that is only
 * somewhat alike does harm, avoiding its hero's name does none. Scoring is the offline score
 * (axes and keywords, no embedding call) so the list is ready before the brief is written.
 */
import type { PipelineHost, ReferenceCard } from "@gen/spec";
import { queryOf } from "./query";
import { admissible, similarity, type ReferenceQuery } from "./similarity";

/**
 * A card at or above this offline score gives its names. The reuse bar (REFERENCE_TUNING.useAt)
 * is 0.62; measured offline scores (similarity.ts) put close games at 0.70 to 0.93, a neighbour
 * (a dungeon crawler against a fox adventure, both top view) at 0.31 and a different genre of the
 * same view at about 0.12. 0.35 takes every close game and the nearer neighbours, which is where
 * a model's own habits repeat a name, and leaves games of another genre out.
 */
export const NAMES_NEAR_AT = 0.35;
/** Most cards whose names are avoided, closest first. */
export const NAMES_MAX_CARDS = 6;
/** Most names in the list (hero and title of every card first), so the block stays short. */
export const NAMES_MAX = 40;
/** How long the pipeline waits for the cards before writing the brief without the list. */
export const NAMES_LOAD_MS = 3000;

/**
 * PIPELINE_REFERENCES: "0" switches references off, names included; "art" (the default) and
 * "all" both avoid names, since that costs nothing and protects the story. A tiny local reader
 * so this file does not depend on reference/mode.ts; the lead may swap it for referenceMode(env).
 */
export function namesOn(env: Record<string, string | undefined>): boolean {
  return (env.PIPELINE_REFERENCES ?? "").trim() !== "0";
}

/** The names to avoid from these cards for this query: deduped (case-insensitive), at most NAMES_MAX. */
export function takenNames(cards: ReferenceCard[], query: ReferenceQuery): string[] {
  const near = cards
    .filter((c) => c?.what && c.taken && admissible(query, c))
    .map((card) => ({ card, score: similarity(query, card) }))
    .filter((x) => x.score >= NAMES_NEAR_AT)
    .sort((a, b) => b.score - a.score || (a.card.gameId < b.card.gameId ? -1 : a.card.gameId > b.card.gameId ? 1 : 0))
    .slice(0, NAMES_MAX_CARDS)
    .map((x) => x.card.taken!);
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (n: unknown) => {
    if (typeof n !== "string" || out.length >= NAMES_MAX) return;
    const name = n.replace(/\s+/g, " ").trim().slice(0, 60);
    const key = name.toLowerCase();
    if (name.length < 2 || seen.has(key)) return;
    seen.add(key);
    out.push(name);
  };
  // Hero and title of every card first, then places, cast and quests, a card at a time.
  for (const t of near) add(t.hero);
  for (const t of near) add(t.title);
  for (const t of near) for (const n of [...(t.places ?? []), ...(t.cast ?? []), ...(t.quests ?? [])]) add(n);
  return out;
}

/**
 * The taken-names list for a run, before its brief: [] without a library, with references off,
 * when loading fails, or when the cards have not answered within `timeoutMs`.
 */
export async function loadTakenNames(input: {
  host: PipelineHost;
  axes: Record<string, string>;
  open?: string;
  prompt: string;
  mature: boolean;
  log?: (s: string) => void;
  timeoutMs?: number;
}): Promise<string[]> {
  const log = input.log ?? (() => {});
  if (!input.host.loadReferences || !namesOn(input.host.env)) return [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((resolve) => {
    timer = setTimeout(() => resolve("late"), input.timeoutMs ?? NAMES_LOAD_MS);
  });
  try {
    const cards = await Promise.race([Promise.resolve().then(() => input.host.loadReferences!()), late]);
    if (cards === "late") {
      log("[names] reference cards slow to load; writing without the taken names");
      return [];
    }
    if (!Array.isArray(cards) || !cards.length) return [];
    const names = takenNames(cards, queryOf(input));
    if (names.length) log(`[names] ${names.length} names taken by close published games`);
    return names;
  } catch (err) {
    log(`[names] could not load cards: ${String((err as Error)?.message ?? err).slice(0, 160)}`);
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/* ------------------------------------------------------------ collisions */

const key = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().toLowerCase() : "");

/** The entries of `names` that are, whole and ignoring case, one of `taken`. */
export function collisions(names: { what: string; name: unknown }[], taken: readonly string[] | undefined): { what: string; name: string }[] {
  if (!taken?.length) return [];
  const set = new Set(taken.map(key));
  const out: { what: string; name: string }[] = [];
  for (const n of names) {
    const k = key(n.name);
    if (k && set.has(k)) out.push({ what: n.what, name: String(n.name).trim() });
  }
  return out;
}

/** A brief's hero name and title against the taken list. */
export function briefCollisions(brief: { title?: unknown; player?: { name?: unknown } }, taken: readonly string[] | undefined) {
  return collisions([{ what: "hero", name: brief.player?.name }, { what: "title", name: brief.title }], taken);
}

/** A finished spec's hero, title, region names and quest titles against the taken list. */
export function specCollisions(spec: { meta: { title: string }; player: { name: string }; regions: { name: string }[]; quests: { title: string }[] }, taken: readonly string[] | undefined) {
  return collisions([
    { what: "hero", name: spec.player.name },
    { what: "title", name: spec.meta.title },
    ...spec.regions.map((r) => ({ what: "place", name: r.name })),
    ...spec.quests.map((q) => ({ what: "quest", name: q.title })),
  ], taken);
}

/** The report notes for a finished spec's remaining collisions (one per name); none when there are none. */
export function collisionNotes(spec: Parameters<typeof specCollisions>[0], taken: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  return specCollisions(spec, taken)
    .filter((c) => !seen.has(c.name.toLowerCase()) && seen.add(c.name.toLowerCase()))
    .map((c) => `name also used by another published game: ${c.name} (${c.what})`);
}

/* ----------------------------------------------------------------- block */

export const NAMES_HEADER = "# Names already used";

/**
 * The block the naming stages get when the list is not empty; "" otherwise. Plain, no reasons
 * and no game named: the names are listed only as names this game may not use.
 */
export function takenNamesBlock(names: readonly string[] | undefined): string {
  if (!names?.length) return "";
  const lines = [
    NAMES_HEADER,
    `Names already used by other published games. This game needs its own: do not use any of these for the hero, a character, a place, a quest or the title: ${names.join(", ")}.`,
    "Its story and characters must also be its own, not a retelling.",
  ];
  return lines.join("\n");
}

/** The line added to the brief's user message when it is asked again because its hero or title is taken. */
export function renameLine(found: readonly { what: string; name: string }[]): string {
  const list = found.map((c) => `"${c.name}" for the ${c.what}`).join(" and ");
  return `Your last answer used ${list}, already used by another published game. Write the brief again with new names of your own.`;
}
