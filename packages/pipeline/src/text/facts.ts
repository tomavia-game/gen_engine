import type { GameSpec } from "@gen/spec";
import { endsCutOff, splitSentences } from "@gen/spec";
import { factLines, factRegion, isFactRule, isFiller, PLAIN_LIMITS, plainTextIssues, startsWithVerb, TIC } from "@gen/verify";
import { scrubText } from "../protected";

type Spec = GameSpec;

export const FACT_MAX = PLAIN_LIMITS.feedback;

const ORDER = /^\W*\w+(?: (?:on|off|up|down|to|for|at|with|out))? (?:the|a|an|your|all|each|every|both|it|them|this|that|these|those|\d+|two|three|four|five|six|seven)\b/i;
const ADDRESS = /\b(?:you|your|yours|yourself|we|us|our|ours|i|me|my|mine|let's)\b/i;
const STATES = /\b(?:is|are|was|were|has|have|had|can|could|did|does|do|will|would|may|might|must|made|built|wrote|kept|held|found|took|gave|grew|came|became|began|ran|sang|thought|brought|meant|stood|put|cut|lay|lie|live|eat|ate|drink|drank|use|need|make|give|take|grow|come|spend|sleep|fly|flew|swim|swam|won|led|fought|knew|saw|told|sold|taught|wore|drew|rode|spoke|\w{2,}(?:ed|es|s))\b/i;
const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
const SMALL = new Set(["the", "a", "an", "of", "in", "on", "to", "and", "or", "for", "with", "by", "at", "from", "as", "is", "are", "was", "were", "it", "its", "their", "they", "that", "this", "ancient", "about", "called"]);
const content = (s: string) => new Set(words(s).filter((w) => !SMALL.has(w)));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function sameFact(a: string, b: string): boolean {
  const [x, y] = [content(a), content(b)];
  if (!x.size || !y.size) return false;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.min(x.size, y.size) >= 0.8;
}

function gameNames(spec: Spec, subject: string): string[] {
  const real = new Set(words(subject));
  const bare = (n: string) => n.trim().replace(/^the\s+/i, "");
  const people = [spec.player.name, ...spec.npcs.map((n) => n.name), ...spec.bosses.map((b) => b.name)].map(bare);
  const things = [...spec.items, ...spec.objects, ...spec.enemies, ...spec.weapons].map((x) => bare(x.name)).filter((n) => /\s/.test(n));
  return [...people, ...things].filter((n) => n.length >= 3 && !words(n).every((w) => real.has(w)));
}

export function factIssue(spec: Spec, text: string, subject = "", others: readonly string[] = []): string {
  const t = text.trim();
  if (!t) return "nothing was written";
  if (t.length > FACT_MAX) return `it is longer than ${FACT_MAX} characters`;
  if (t.includes("?")) return "it is a question";
  if (/[{}]/.test(t)) return "it names a control";
  if (splitSentences(t).some((s) => startsWithVerb(s) && ORDER.test(s))) return "it is an instruction";
  if (ADDRESS.test(t)) return "it speaks to the player";
  if (TIC.test(t) || isFiller(t) || endsCutOff(t) || words(t).length < 4 || !STATES.test(t.replace(/^\W*\w+/, ""))) return "it is not a full statement";
  const named = gameNames(spec, subject).find((n) => new RegExp(`(?<![A-Za-z])${escape(n)}(?![A-Za-z])`).test(t));
  if (named) return `it is about ${named}, which is a thing of the game`;
  if (scrubText(t) !== t) return "it holds a protected name";
  if (others.some((o) => sameFact(o, t))) return "another place already teaches it";
  return "";
}

export function dropUnplainFacts(spec: Spec, note: (region: string, why: string) => void): void {
  const bad = new Map<string, string>();
  for (const i of plainTextIssues(spec)) {
    const r = spec.rules[Number(/^rules\[(\d+)\]/.exec(i.path)?.[1] ?? -1)];
    if (r && isFactRule(spec, r)) bad.set(r.id, i.code);
  }
  spec.rules = spec.rules.filter((r) => {
    const why = isFactRule(spec, r) ? bad.get(r.id) : undefined;
    if (why) note(factRegion(r), why);
    return !why;
  });
}

export function restoreFacts(spec: Spec, before: ReadonlyMap<string, string>): void {
  for (const r of spec.rules) {
    const text = isFactRule(spec, r) ? before.get(factRegion(r)) : undefined;
    const shown = r.do.find((a) => a.do === "hint");
    if (text && shown) shown.text = text;
  }
}
