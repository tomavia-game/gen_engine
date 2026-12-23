import { splitSentences, type GameSpec } from "@gen/spec";
import { namedEntities } from "./text";

const PLACE = /\b(?:at|to|in|into|inside|by|near|beside|behind|toward|towards|from|outside)\s+(?:the\s+)?((?:[A-Z][\w'’]*)(?:\s+(?:of\s+(?:the\s+)?)?[A-Z][\w'’]*)*)/g;
const NOT_PLACES = new Set(["i", "me", "you", "him", "her", "them", "us", "it", "time", "case", "fact", "turn", "order", "town", "here", "there"]);

const norm = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/['’]s\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function placePhrases(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(PLACE)) {
    const p = m[1]!.trim();
    if (!NOT_PLACES.has(p.toLowerCase())) out.push(p);
  }
  return out;
}

export function unknownPlaces(spec: GameSpec, text: string): string[] {
  const tables = spec as unknown as Record<string, { name?: string }[] | undefined>;
  const more = ["factions", "vehicles", "peds", "creatures", "jobs", "properties", "blocks"].flatMap((k) => (Array.isArray(tables[k]) ? tables[k]!.map((x) => x?.name ?? "") : []));
  const known = [...new Set([...namedEntities(spec).map((e) => e.name), ...more].map(norm).filter(Boolean))];
  return placePhrases(text).filter((p) => {
    const n = norm(p);
    return !!n && !known.some((k) => k === n || n.includes(k) || k.includes(n));
  });
}

export function sentencesNamingUnknownPlaces(spec: GameSpec, text: string): string[] {
  return splitSentences(text).filter((s) => unknownPlaces(spec, s).length > 0);
}
