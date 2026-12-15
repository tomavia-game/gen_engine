/**
 * What the creator reads besides the diff of the two games: lines that come from the request itself
 * (a name the thing already had, a setting the game has no tier for), and suggestions under an answer
 * that are true for this request (never a kind of change the same request was just turned away for).
 */
import type { RevisionArea } from "@gen/spec";
import { missingLine } from "./dials";
import type { Triage } from "./triage";

/** The line for a rename to the name the thing already has. */
export const alreadyNamedLine = (name: string) => `${name} already has that name, so nothing needed renaming.`;

/**
 * Lines a change list carries from the request: `first` go before every line of the diff (a rename is said
 * before anything about what that character says), `last` after it.
 */
export function requestLines(tri: Pick<Triage, "alreadyNamed" | "missing" | "renames">): { first: string[]; last: string[] } {
  const renamedTo = new Set(tri.renames.map(([, to]) => to.trim().toLowerCase()));
  return {
    first: (tri.alreadyNamed ?? []).filter((n) => !renamedTo.has(n.trim().toLowerCase())).map(alreadyNamedLine),
    last: (tri.missing ?? []).map(missingLine),
  };
}

/** Which kind of change a suggestion offers. */
const KINDS: [RegExp, RevisionArea | "structure"][] = [
  [/\b(add|remove|new|another|cut|take out)\b/i, "structure"],
  [/\b(easier|harder|difficult|difficulty|tougher|weaker|stronger|slower|faster)\b/i, "balance"],
  [/\b(names?|rename|dialogue|lines?|text|says?|words?|goal)\b/i, "text"],
  [/\b(looks?|colou?rs?|music|palette|art|sounds?)\b/i, "look"],
];
const STRUCTURE_AREAS: RevisionArea[] = ["enemies", "items", "missions", "places"];

/** Suggestions to offer when every one given was struck, one per kind of change. */
const FALLBACK = ["Change a name or a line of dialogue.", "Make the game or a boss easier or harder.", "Change how a character or a place looks.", "Add or remove an enemy or an item."];

/**
 * The suggestions under an answer that turned the request away, without any kind of change the request
 * itself asked for: a refused addition never lists "Add ...", a request with a difficulty part never ends
 * with "Make the game or a boss easier or harder". When nothing is left, other kinds are offered.
 */
export function trueSuggestions(suggestions: readonly string[], tri: Pick<Triage, "areas" | "adds" | "balance" | "missing">): string[] {
  const asked = new Set<RevisionArea | "structure">(tri.areas);
  if (tri.balance.length || tri.missing.length) asked.add("balance");
  if (tri.adds || tri.areas.some((a) => STRUCTURE_AREAS.includes(a))) asked.add("structure");
  const ok = (s: string) => !KINDS.some(([re, k]) => asked.has(k) && re.test(s));
  const kept = suggestions.filter(ok);
  if (kept.length) return kept;
  return FALLBACK.filter(ok).slice(0, 3);
}
