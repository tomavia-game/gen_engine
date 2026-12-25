import type { ChecklistItem, GameSpec } from "@gen/spec";
import { READ_CHECK, promisesReading, readableCopies, readableItems, readings, singularWord } from "@gen/verify";
import { clip } from "../util/text";

const THINGS = "logs?|logbooks?|notes?|letters?|diar(?:y|ies)|journals?|pages?|books?|records?|recordings?|tapes?|messages?|memos?|reports?|entries|entry|scrolls?|manuscripts?|postcards?";
const ASKED = new RegExp(`\\b(?:read(?:s|ing)?(?: (?:through|over))?|listen(?:s|ing)? to) ((?:[a-z'-]+ ){0,4}?)(${THINGS})\\b`, "g");
const DENIED = /\b(?:not|no|never|without|instead of|rather than|don't|can't|cannot|nobody|who|which|that)\b[^.;:!?]{0,16}$/;
const SMALL = /^(?:a|an|the|my|our|your|his|her|their|its|this|that|these|those|some|any|every|each|all|more|many|few|old|new|lost|hidden|left|of|from|with|and|or|to|in|on|for|find|collect|one|two|three|four|five|six|seven|eight|nine|ten|\d+)$/;

export function readRequest(prompt: string): string {
  const p = prompt.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ");
  for (const m of p.matchAll(ASKED)) {
    if (DENIED.test(p.slice(Math.max(0, m.index - 40), m.index))) continue;
    const words = m[1]!.trim().split(" ").filter((w) => w && !SMALL.test(w));
    return clip([...words.slice(-2), singularWord(m[2]!)].join(" "), 40);
  }
  return "";
}

const many = (thing: string) => (/[^aeiou]y$/.test(thing) ? `${thing.slice(0, -1)}ies` : `${thing}s`);

export const readPreference = (thing: string, open: boolean): string =>
  open
    ? `The prompt asks the player to read ${many(thing)}. In this engine that is an item of kind note, whose description is what the player reads. Plan three to six of them, each with its own words, and never promise a ${thing} that has none.`
    : `The prompt asks the player to read ${many(thing)}. Plan one item called after them ("${thing}" in its name, kind quest), three to six copies of it in chests along the way, and no other item with that word in its name. A later stage writes what each copy says and the engine shows it when the player finds it, and the engine adds its own requirement for them: leave the reading out of the checklist.`;

export function withReadPromise<T extends { checklist?: unknown[] }>(brief: T, thing: string | undefined): T {
  if (!thing) return brief;
  const list = (brief.checklist ?? []) as { text?: string; check?: string }[];
  if (list.some((c) => c.check === READ_CHECK)) return brief;
  const rest = list.filter((c) => !(c.check === "manual" && /\bread(?:s|ing)?\b/i.test(c.text ?? "") && new RegExp(`\\b${thing.split(" ").pop()}`, "i").test(c.text ?? "")));
  const promise: Omit<ChecklistItem, "id"> = { text: clip(`Each ${thing} you find shows a text of its own.`, 160), check: READ_CHECK, ref: thing, n: 0 };
  return { ...brief, checklist: [...rest.slice(0, 15), promise] };
}

export function readingsWanted(spec: GameSpec, thing: string): { id: string; name: string; copies: number }[] {
  return spec.open ? [] : readableItems(spec, thing).map((i) => ({ id: i.id, name: i.name, copies: Math.min(12, readableCopies(spec, i.id)) })).filter((i) => i.copies > 0);
}

export function readingsBlock(thing: string, prompt: string, wanted: readonly { id: string; name: string; copies: number }[]): string {
  return `# Things to read
The creator asked for a game in which the player reads ${many(thing)}. Their request: """${prompt.slice(0, 600)}"""
Also write readings: for each of these items, one text per copy, in the order the player finds them: ${wanted.map((w) => `${w.id} (${w.name}, ${w.copies} ${w.copies === 1 ? "copy" : "copies"})`).join(", ")}.
- Each text is what is written there, in the words of the person who wrote it: one to three short, plain sentences, at least 40 and under 220 characters.
- Each one says something new, and together they tell what happened before the game begins. The first can be read alone; the last makes the rest clear.
- Say nothing that the game so far contradicts, and name only its own people and places. Never tell where a key, a chest or a switch is, how a fight goes, or what the player can do: the text is a story, not a hint.
- The word limits for other text do not apply to these texts; the length above does.
- Do not number them or begin with the item's name; the engine does both.
- Keep them out of the rules: a rule never shows such a text.`;
}

export function readingLine(spec: GameSpec): string[] {
  const thing = promisesReading(spec)?.ref;
  if (!thing) return [];
  const { found, unread } = readings(spec);
  const asked = `The game was asked to let you read ${many(thing)}.`;
  if (!found) return [`${asked} It has none.`];
  if (!unread.length) return [];
  const n = unread.reduce((s, u) => s + u.missing, 0);
  return [n === found ? `${asked} ${found === 1 ? "The one you find has" : `The ${found} you find have`} nothing written in ${found === 1 ? "it" : "them"}.` : `${asked} ${n} of the ${found} you find ${n === 1 ? "has" : "have"} no text of ${n === 1 ? "its" : "their"} own.`];
}
