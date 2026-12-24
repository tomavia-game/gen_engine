import { maskTextNames } from "@gen/spec";
import { retoldLines } from "./signs";

const LEAST = 10;
const surplus = (rows: readonly number[], lines: number, share: number, floor: number) => (lines < LEAST ? [] : rows.slice(Math.max(floor, Math.ceil(share * lines))));
const rowsWith = (lines: readonly string[], re: RegExp) => lines.flatMap((l, i) => (re.test(l) ? [i] : []));

const TAIL = /\bbecause\b|, so\b|[.!?] So\b/;
const PAPER = /\b(?:accounts?|ledgers?|deeds?|receipts?|invoices?|paperwork|papers|signatures?|signed|permits?|licen[cs]es?|bookings?|schedules?|timetables?|contracts?|records?|registers?|documents?|payroll|insurance|clerks?|budgets?|appointments?|slips?|certificates?|claims?|office)\b/i;
const MYSELF = /^(?:well,? |no,? |yes,? |sorry,? |please,? )?I(?:['’](?:m|ve|d|ll))?\b/;
const COACH = /\b(?:(?:step|jump|stand|stay|move|get) (?:back|clear|aside|over|out of)|sidestep|dodge|duck|when (?:i|it) (?:swing|charge|jump|land|stop|pause)s?|before (?:i|you) (?:strike|swing|hit)|hit me (?:when|after|from)|from behind|my (?:next )?(?:swing|charge|slam|attack|volley)s?)\b/i;

export const HABIT = { tails: 0.08, paper: 0.06, myself: 0.34 } as const;

export const reasonTails = (lines: readonly string[]): number[] => surplus(rowsWith(lines, TAIL), lines.length, HABIT.tails, 2);

export const paperTalk = (lines: readonly string[], names: readonly string[] = []): number[] =>
  surplus(rowsWith(lines.map((l) => maskTextNames(l, names)), PAPER), lines.length, HABIT.paper, 1);

export const opensWithMyself = (lines: readonly string[]): number[] => surplus(rowsWith(lines, MYSELF), lines.length, HABIT.myself, 3);

export const teachesFight = (line: string): boolean => COACH.test(line);

export interface SaidBy { text: string; speaker?: string }

const words = (text: string) => text.replace(/’/g, "'").replace(/[^A-Za-z0-9' ]+/g, " ").toLowerCase().split(/\s+/).filter(Boolean);

export function sharedFrames(lines: readonly SaidBy[], names: readonly string[] = []): { line: number; frame: string }[] {
  const by = new Map<string, { rows: number[]; people: Set<string> }>();
  lines.forEach((l, i) => {
    const two = words(maskTextNames(l.text, names)).slice(0, 2);
    if (two.length < 2 || two.includes("name") || /^(?:the|a|an)$/.test(two[0]!)) return;
    const at = by.get(two.join(" ")) ?? { rows: [], people: new Set<string>() };
    at.rows.push(i);
    at.people.add(l.speaker ?? "");
    by.set(two.join(" "), at);
  });
  const least = Math.max(2, Math.ceil(0.04 * lines.length));
  return [...by].filter(([, v]) => v.people.size > 1).flatMap(([frame, v]) => v.rows.slice(least).map((line) => ({ line, frame })));
}

export function repeatsSelf(lines: readonly SaidBy[], names: readonly string[] = []): number[] {
  const mine = new Map<string, number[]>();
  lines.forEach((l, i) => { if (l.speaker) mine.set(l.speaker, [...(mine.get(l.speaker) ?? []), i]); });
  return [...mine.values()].flatMap((rows) => retoldLines(rows.map((i) => lines[i]!.text), names, "likely").map((k) => rows[k]!)).sort((a, b) => a - b);
}
