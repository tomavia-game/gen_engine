import { endsCutOff, type GameSpec } from "@gen/spec";
import { READ_MIN, isReadRule } from "@gen/verify";
import { scrubText } from "../protected";
import { sameFact } from "./facts";

type Spec = GameSpec;

export const READING_MAX = 230;

export const isReading = (spec: Spec, dialogue: string): boolean => spec.rules.some((r) => r.id === dialogue && isReadRule(spec, r));

export function readingIssue(text: string, others: readonly string[] = []): string {
  const t = text.trim();
  if (!t) return "nothing was written";
  if (t.length < READ_MIN) return `it is shorter than ${READ_MIN} characters`;
  if (t.length > READING_MAX) return `it is longer than ${READING_MAX} characters`;
  if (/[{}]/.test(t)) return "it names a control";
  if (endsCutOff(t)) return "it is cut off";
  if (scrubText(t) !== t) return "it holds a protected name";
  if (others.some((o) => sameFact(o, t))) return "another one already says it";
  return "";
}

export function readingLines(spec: Spec): Map<string, string> {
  return new Map(spec.dialogues.filter((d) => isReading(spec, d.id)).map((d) => [d.id, d.nodes[0]!.text]));
}

export function restoreReadings(spec: Spec, before: ReadonlyMap<string, string>): void {
  for (const d of spec.dialogues) {
    const text = before.get(d.id);
    if (text !== undefined && isReading(spec, d.id)) d.nodes[0]!.text = text;
  }
}

export function dropReadings(spec: Spec, gone: (id: string) => boolean): string[] {
  const out = spec.dialogues.filter((d) => isReading(spec, d.id) && gone(d.id)).map((d) => d.id);
  spec.dialogues = spec.dialogues.filter((d) => !out.includes(d.id));
  spec.rules = spec.rules.filter((r) => !out.includes(r.id));
  return out;
}
