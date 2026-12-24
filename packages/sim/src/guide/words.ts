import { placeInSentence, plural } from "@gen/spec";

export { plural };

export function aOrAn(word: string): string {
  const w = word.trim().toLowerCase();
  if (/^(uni|use|usu|uti|eu|one|once)/.test(w)) return "a";
  if (/^(hour|honest|honou?r|heir)/.test(w)) return "an";
  return /^[aeiou]/.test(w) ? "an" : "a";
}

const startsWithThe = (name: string) => /^the\s/i.test(name);
const possessive = (name: string) => /['’]s\b/.test(name);

export function proper(name: string): string {
  return startsWithThe(name) ? `the${name.slice(3)}` : name;
}

export function definite(name: string): string {
  if (startsWithThe(name)) return `the${name.slice(3)}`;
  if (possessive(name)) return name;
  return `the ${name}`;
}

export function looksPlural(name: string): boolean {
  const head = name.split(/ (?:of|for|from|to|in|with|on|at|under) /)[0]!.trim();
  return /[^aeiousy]s$/i.test(head) || /[aeiou][^aeiou]?es$/i.test(head) && !/(ness|less|ss)$/i.test(head);
}

export function indefinite(name: string): string {
  if (startsWithThe(name)) return `the${name.slice(3)}`;
  if (possessive(name) || looksPlural(name)) return name;
  return `${aOrAn(name)} ${name}`;
}

export function count(n: number, name: string): string {
  return n === 1 ? indefinite(name) : `${n} ${plural(name)}`;
}

export function progressOf(have: number, goal: number): string {
  return goal > 1 ? ` (${Math.max(0, Math.min(have, goal))} of ${goal})` : "";
}

export function capitalize(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}

export function sentence(s: string): string {
  const t = capitalize(s.trim().replace(/\s+/g, " "));
  if (!t) return t;
  return /[.!?]["”]?$/.test(t) ? t : `${t}.`;
}

export function listOf(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export { inPlace } from "@gen/spec";

export function fromPlace(regionName: string): string {
  return `from ${placeInSentence(regionName)}`;
}

export function compass(dx: number, dy: number): string {
  const a = Math.atan2(-dy, dx);
  const oct = Math.round(a / (Math.PI / 4));
  return ["east", "northeast", "north", "northwest", "west", "southwest", "south", "southeast"][(oct + 8) % 8]!;
}

export function snappedCompass(nx: number, ny: number): string {
  if (Math.abs(nx) < 0.5 * Math.abs(ny)) return compass(0, ny);
  if (Math.abs(ny) < 0.5 * Math.abs(nx)) return compass(nx, 0);
  return compass(nx, ny);
}
