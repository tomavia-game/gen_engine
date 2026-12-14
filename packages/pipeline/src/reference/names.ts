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
import { referenceMode } from "./mode";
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
 * Longest names block, in characters (code review 2, item 10). The list is cut to fit, from the end
 * (heroes and titles are first), so this block is never the one storedContext drops whole for size.
 */
export const NAMES_BLOCK_MAX = 900;
/** A taken name is at most this many words and characters (code review 2, item 10). */
export const TAKEN_NAME_MAX_WORDS = 4;
export const TAKEN_NAME_MAX_CHARS = 30;

/**
 * A name as it may be stored on a card or shown to a writing stage, or "" when it may not be
 * (code review 2, item 10). A taken name comes from another creator's game and goes into this
 * game's prompts, so it must read as a name and nothing else: letters of any script, digits,
 * spaces, apostrophes and hyphens only (one trailing period is let go, "Jr."), at most
 * TAKEN_NAME_MAX_WORDS words and TAKEN_NAME_MAX_CHARS characters. Anything else (a newline,
 * quotes, colons, brackets, slashes, a sentence) drops the name whole rather than cleaning it,
 * since a short instruction written as a quest title must not reach a prompt in any form.
 */
export function admissibleTakenName(s: unknown): string {
  if (typeof s !== "string") return "";
  if (/[\r\n\u2028\u2029]/.test(s)) return "";
  const name = s.normalize("NFKC").replace(/[ \t]+/g, " ").trim().replace(/\.$/, "").trim();
  if (name.length < 2 || name.length > TAKEN_NAME_MAX_CHARS) return "";
  if (!/^[\p{L}\p{M}\p{N}' \u2019-]+$/u.test(name)) return "";
  if (name.split(" ").length > TAKEN_NAME_MAX_WORDS) return "";
  return name;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The taken names the creator did not write themselves (code review 2, item 4): a name that
 * occurs in any of `creatorTexts` (the prompt, the design-sheet note, plan change requests) as
 * whole words, ignoring case and with any run of whitespace between its words, is the creator's
 * own and is never listed as a name to avoid. "Luna" is dropped by "a hero named Luna" and by
 * "rename the hero to luna"; it is kept for "a lunar base" (only part of a word).
 */
export function withoutCreatorNames(names: readonly string[], creatorTexts: readonly (string | undefined)[]): string[] {
  const text = creatorTexts.filter((t): t is string => typeof t === "string" && !!t.trim()).map((t) => t.normalize("NFKC")).join("\n");
  if (!text) return [...names];
  return names.filter((n) => {
    const words = n.normalize("NFKC").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const re = new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${words.map(escapeRe).join("\\s+")}(?![\\p{L}\\p{M}\\p{N}])`, "iu");
    return !re.test(text);
  });
}

/**
 * PIPELINE_REFERENCES: "0" switches references off, names included; "art" (the default) and
 * "all" both avoid names, since that costs nothing and protects the story.
 */
export function namesOn(env: Record<string, string | undefined>): boolean {
  return referenceMode(env) !== "off";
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
    if (out.length >= NAMES_MAX) return;
    // Old cards were stored before the name rules: read through them again (item 10).
    const name = admissibleTakenName(n);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) return;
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
 * when loading fails, or when the cards have not answered within `timeoutMs`. Names the creator
 * wrote in `creator` (prompt, note, plan changes) are left out (withoutCreatorNames).
 */
export async function loadTakenNames(input: {
  host: PipelineHost;
  axes: Record<string, string>;
  open?: string;
  prompt: string;
  /** Everything the creator wrote for this game: the prompt, the design-sheet note, plan change requests. */
  creator: readonly (string | undefined)[];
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
    const all = takenNames(cards, queryOf(input));
    const names = withoutCreatorNames(all, input.creator);
    if (names.length < all.length) log(`[names] ${all.length - names.length} taken names left out: the creator asked for them`);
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
  const block = (list: readonly string[]) => [
    NAMES_HEADER,
    `Names already used by other published games. This game needs its own: do not use any of these for the hero, a character, a place, a quest or the title: ${list.join(", ")}.`,
    "Its story and characters must also be its own, not a retelling.",
  ].join("\n");
  // Cut from the end (the list is heroes and titles first) until the block fits NAMES_BLOCK_MAX.
  let n = names.length;
  let text = block(names);
  while (n > 1 && text.length > NAMES_BLOCK_MAX) text = block(names.slice(0, --n));
  return text.length > NAMES_BLOCK_MAX ? "" : text;
}

/** The line added to the brief's user message when it is asked again because its hero or title is taken. */
export function renameLine(found: readonly { what: string; name: string }[]): string {
  const list = found.map((c) => `"${c.name}" for the ${c.what}`).join(" and ");
  return `Your last answer used ${list}, already used by another published game. Write the brief again with new names of your own.`;
}
