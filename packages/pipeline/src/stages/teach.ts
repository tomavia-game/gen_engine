import { FACT_CHECK } from "@gen/verify";
import type { ChecklistItem } from "@gen/spec";
import { clip } from "../util/text";

const PUPILS = "(?:kids|children|pupils|students|players|learners|toddlers|(?:my|the|our) (?:class|kids|children|pupils|students|son|daughter|players?))";
const ASKS: RegExp[] = [
  /\b(?:true|real|historical|scientific|science|history|nature|geography|space|animal|fun|interesting|actual|well[- ]known)\s+facts?\b/,
  /\bfacts?\s+(?:about|on)\b/,
  /\b(?:teach(?:es|ing)?|learn(?:s|ing)?)\b[^.!?]{0,30}\bfacts?\b/,
  /\bone\s+(?:\w+\s+)?fact\b/,
  new RegExp(`\\bteach(?:es|ing)?\\s+${PUPILS}\\s+about\\b`),
  new RegExp(`\\b${PUPILS}\\s+(?:can |will |to |should )?learn\\s+about\\b`),
  /\beducational\b/,
  /\blearning (?:game|adventure|puzzle)\b/,
  /\blessons?\s+(?:about|on)\b/,
];
const DENIED = /\b(?:not|no|never|without|instead of|rather than|isn't|don't)\b[^.,;]{0,12}$/;
const FICTION = /^(?:(?:the|a|an|this|that)\s+)?(?:murder|crime|case|killer|theft|thief|victim|suspects?|mystery|truth|culprit|curse|past)\b|^(?:my|his|her|their|our|your|its|me|you|him|them|it|who|what|why|how|where|when)\b/i;
const END = /[,.;:!?()"\n]|\s(?:with|where|while|when|which|who|that|using|by|before|after|as (?:i|you|we|the)|in (?:each|every|a|an|the)|for|and (?:i|you|we|then|the|a)|at|on|per|each|every|through|from)\b/i;

function subjectIn(s: string): string {
  for (const m of s.matchAll(/\b(?:about|on)\s+/gi)) {
    const rest = s.slice(m.index + m[0].length);
    const subject = rest.slice(0, END.exec(rest)?.index ?? rest.length).trim();
    if (subject.length >= 3 && subject.length <= 60 && !FICTION.test(subject)) return subject;
  }
  return "";
}

export function teachRequest(text: string): string {
  const said = text.replace(/\s+/g, " ");
  for (const s of said.split(/(?<=[.!?])\s+/)) {
    const low = s.toLowerCase();
    for (const re of ASKS) {
      const m = re.exec(low);
      if (!m || DENIED.test(low.slice(0, m.index))) continue;
      const after = s.slice(m.index);
      if (/\b(?:about|on)\s/i.test(after) && !subjectIn(after)) continue;
      const subject = subjectIn(after) || subjectIn(s) || subjectIn(said);
      if (subject) return subject;
    }
  }
  return "";
}

export const factPreference = (subject: string): string =>
  `The prompt asks the game to teach true facts about ${subject}. A later stage writes one fact for each place and the engine shows it to the player there, and the engine adds its own requirement for them: leave the facts out of the checklist and out of the cast's lines, and never make a puzzle's answer rest on something about ${subject} that is not true.`;

const TELLS = /\bfacts?\b/i;
const TEACHES = /\b(?:teach\w*|learn\w*|lessons?|educational)\b/i;

export function withFactPromise<T extends { checklist?: unknown[] }>(brief: T, subject: string | undefined): T {
  if (!subject) return brief;
  const list = (brief.checklist ?? []) as { text?: string; check?: string }[];
  if (list.some((c) => c.check === FACT_CHECK)) return brief;
  const last = subject.toLowerCase().split(" ").pop()!;
  const rest = list.filter((c) => !(c.check === "manual" && (TELLS.test(c.text ?? "") || (TEACHES.test(c.text ?? "") && (c.text ?? "").toLowerCase().includes(last)))));
  const promise: Omit<ChecklistItem, "id">[] = [
    { text: clip(`A fact about ${subject} is shown in each place.`, 160), check: FACT_CHECK, ref: subject, n: 0 },
    { text: clip(`Every fact about ${subject} is true.`, 160), check: "manual", ref: "", n: 0 },
  ];
  return { ...brief, checklist: [...rest.slice(0, 13), ...promise] };
}

export function factsBlock(subject: string, prompt: string, regions: readonly { id: string; name: string }[]): string {
  return `# Facts to teach
The creator asked this game to teach true facts about ${subject}. Their request: """${prompt.slice(0, 600)}"""
Also write facts: one for each of these regions, shown to the player there: ${regions.map((r) => `${r.id} (${r.name})`).join(", ")}.
- Each is one plain statement about ${subject} in the real world, under 90 characters, in words the audience of the request reads easily.
- Use only the best-known facts: ones a general reader could look up in any encyclopedia and find said the same way. Where historians or scientists disagree, or where the popular version is a myth, choose another.
- Leave out every name, date and number you are not certain of. When you are not certain of a fact, choose a simpler one; write "" rather than guess.
- Say only what holds without exceptions: "many", "often" or "most" where it was not always so.
- Pick a fact that suits what the region shows when a well-known one does; otherwise any well-known fact about ${subject}. Every region has a different one.
- Never mention this game's people, things or steps. No "you", no question, no instruction, no hint for a puzzle.
- The word limits for other text do not apply to a fact; the length above does.
- Keep the facts out of the rules: a rule never teaches.`;
}
