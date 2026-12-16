/**
 * Places a line names that the game does not have (#120: "Stand at the Accuse Altar by the
 * Long Table" in a game with a Long Table and no altar).
 *
 * A place is read as a title-case phrase after a word of place ("at the Accuse Altar", "to
 * Gull Rock", "inside the Ice Room"). It is known when it is, contains, or sits inside a name
 * of the game: a region, landmark, object, person, item, enemy or boss. This is the regional
 * half of the wrong-place detector; the open-world one (stream K, #76) may replace or extend it.
 */
import { splitSentences, type GameSpec } from "@gen/spec";
import { namedEntities } from "./text";

const PLACE = /\b(?:at|to|in|into|inside|by|near|beside|behind|toward|towards|from|outside)\s+(?:the\s+)?((?:[A-Z][\w'’]*)(?:\s+(?:of\s+(?:the\s+)?)?[A-Z][\w'’]*)*)/g;
/** Title-case words that are not places: the start of a sentence after a preposition is rare, but these show up. */
const NOT_PLACES = new Set(["i", "me", "you", "him", "her", "them", "us", "it", "time", "case", "fact", "turn", "order", "town", "here", "there"]);

const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/['’]s\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Title-case place phrases a text names after a word of place. */
export function placePhrases(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(PLACE)) {
    const p = m[1]!.trim();
    if (!NOT_PLACES.has(p.toLowerCase())) out.push(p);
  }
  return out;
}

/** The place phrases of a text that match no name of the game. */
export function unknownPlaces(spec: GameSpec, text: string): string[] {
  // Open-world tables name groups and things too ("the Gulls" of the Brass Gulls).
  const tables = spec as unknown as Record<string, { name?: string }[] | undefined>;
  const more = ["factions", "vehicles", "peds", "creatures", "jobs", "properties", "blocks"].flatMap((k) => (Array.isArray(tables[k]) ? tables[k]!.map((x) => x?.name ?? "") : []));
  const known = [...new Set([...namedEntities(spec).map((e) => e.name), ...more].map(norm).filter(Boolean))];
  return placePhrases(text).filter((p) => {
    const n = norm(p);
    // Names of the game inside a longer phrase ("the Grand Lobby's door") or a phrase inside a name ("Spire" of "Governor's Spire").
    return !!n && !known.some((k) => k === n || n.includes(k) || k.includes(n));
  });
}

/** Sentences of a text that name a place the game does not have. */
export function sentencesNamingUnknownPlaces(spec: GameSpec, text: string): string[] {
  return splitSentences(text).filter((s) => unknownPlaces(spec, s).length > 0);
}
