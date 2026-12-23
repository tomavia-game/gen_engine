import type { RevisionArea } from "@gen/spec";
import { missingLine } from "./dials";
import type { Triage } from "./triage";

export const alreadyNamedLine = (name: string) => `${name} already has that name, so nothing needed renaming.`;

export function requestLines(tri: Pick<Triage, "alreadyNamed" | "missing" | "renames">): { first: string[]; last: string[] } {
  const renamedTo = new Set(tri.renames.map(([, to]) => to.trim().toLowerCase()));
  return {
    first: (tri.alreadyNamed ?? []).filter((n) => !renamedTo.has(n.trim().toLowerCase())).map(alreadyNamedLine),
    last: (tri.missing ?? []).map(missingLine),
  };
}

const KINDS: [RegExp, RevisionArea | "structure"][] = [
  [/\b(add|remove|new|another|cut|take out)\b/i, "structure"],
  [/\b(easier|harder|difficult|difficulty|tougher|weaker|stronger|slower|faster)\b/i, "balance"],
  [/\b(names?|rename|dialogue|lines?|text|says?|words?|goal)\b/i, "text"],
  [/\b(looks?|colou?rs?|music|palette|art|sounds?)\b/i, "look"],
];
const STRUCTURE_AREAS: RevisionArea[] = ["enemies", "items", "missions", "places"];

export function trueSuggestions(suggestions: readonly string[], tri: Pick<Triage, "areas" | "adds" | "balance" | "missing">): string[] {
  const asked = new Set<RevisionArea | "structure">(tri.areas);
  if (tri.balance.length || tri.missing.length) asked.add("balance");
  if (tri.adds || tri.areas.some((a) => STRUCTURE_AREAS.includes(a))) asked.add("structure");
  const ok = (s: string) => !KINDS.some(([re, k]) => asked.has(k) && re.test(s));
  return suggestions.filter(ok);
}
