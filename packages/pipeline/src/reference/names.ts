import { errorName } from "./check";
import { referenceMode } from "./mode";
import type { PipelineHost, ReferenceCard } from "@gen/spec";
import { queryOf } from "./query";
import { admissible, similarity, type ReferenceQuery } from "./similarity";

export const NAMES_NEAR_AT = 0.35;
export const NAMES_MAX_CARDS = 6;
export const NAMES_MAX = 40;
export const NAMES_LOAD_MS = 3000;
export const NAMES_BLOCK_MAX = 900;
export const TAKEN_NAME_MAX_WORDS = 4;
export const TAKEN_NAME_MAX_CHARS = 30;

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

export function namesOn(env: Record<string, string | undefined>): boolean {
  return referenceMode(env) !== "off";
}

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
    const name = admissibleTakenName(n);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) return;
    seen.add(key);
    out.push(name);
  };
  for (const t of near) add(t.hero);
  for (const t of near) add(t.title);
  for (const t of near) for (const n of [...(t.places ?? []), ...(t.cast ?? []), ...(t.quests ?? [])]) add(n);
  return out;
}

export async function loadTakenNames(input: {
  host: PipelineHost;
  axes: Record<string, string>;
  open?: string;
  prompt: string;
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
    log(`[names] could not load cards: ${errorName(err)}`);
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const key = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().toLowerCase() : "");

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

export function briefCollisions(brief: { title?: unknown; player?: { name?: unknown } }, taken: readonly string[] | undefined) {
  return collisions([{ what: "hero", name: brief.player?.name }, { what: "title", name: brief.title }], taken);
}

export function specCollisions(spec: { meta: { title: string }; player: { name: string }; regions: { name: string }[]; quests: { title: string }[] }, taken: readonly string[] | undefined) {
  return collisions([
    { what: "hero", name: spec.player.name },
    { what: "title", name: spec.meta.title },
    ...spec.regions.map((r) => ({ what: "place", name: r.name })),
    ...spec.quests.map((q) => ({ what: "quest", name: q.title })),
  ], taken);
}

export function collisionNotes(spec: Parameters<typeof specCollisions>[0], taken: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  return specCollisions(spec, taken)
    .filter((c) => !seen.has(c.name.toLowerCase()) && seen.add(c.name.toLowerCase()))
    .map((c) => `name also used by another published game: ${c.name} (${c.what})`);
}

export const NAMES_HEADER = "# Names already used";

export function takenNamesBlock(names: readonly string[] | undefined): string {
  if (!names?.length) return "";
  const block = (list: readonly string[]) => [
    NAMES_HEADER,
    `Names already used by other published games. This game needs its own: do not use any of these for the hero, a character, a place, a quest or the title: ${list.join(", ")}.`,
    "Its story and characters must also be its own, not a retelling.",
  ].join("\n");
  let n = names.length;
  let text = block(names);
  while (n > 1 && text.length > NAMES_BLOCK_MAX) text = block(names.slice(0, --n));
  return text.length > NAMES_BLOCK_MAX ? "" : text;
}

export function renameLine(found: readonly { what: string; name: string }[]): string {
  const list = found.map((c) => `"${c.name}" for the ${c.what}`).join(" and ");
  return `Your last answer used ${list}, already used by another published game. Write the brief again with new names of your own.`;
}
