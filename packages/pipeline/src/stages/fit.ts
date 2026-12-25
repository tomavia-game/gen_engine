import { foeKind } from "@gen/verify";
import type { BriefOut } from "../authoring/schemas";

const PAPER = /\b(?:accounts?|ledgers?|deeds?|receipts?|invoices?|paperwork|papers|signatures?|signed|permits?|licen[cs]es?|bookings?|schedules?|timetables?|contracts?|records|registers?|documents?|payroll|insurance|certificates?)\b/gi;
const PAPER_PLOT = 3;

const papers = (text: string) => new Set((text.match(PAPER) ?? []).map((w) => w.toLowerCase())).size;

export function storyFaults(brief: BriefOut, prompt: string): string[] {
  const out: string[] = [];
  for (const b of brief.bosses ?? []) {
    if (foeKind({ name: b.name, title: b.title, looks: b.concept }) === "innocent") out.push(`The boss "${b.name}" means no harm, and nobody wants to beat it. Give the fight to whoever did the harm in the story.`);
  }
  const plot = [brief.story, brief.tagline, brief.choice, ...(brief.beats ?? []), ...(brief.cast ?? []).map((c) => c.concept), ...(brief.items ?? []).map((i) => `${i.name} ${i.purpose}`)].join(" ");
  if (!papers(prompt) && papers(plot) >= PAPER_PLOT) out.push("The story turns on papers and accounts, which the request never asked for. Give it a harm people feel: somebody taken, hurt, betrayed, hunted, robbed or left behind.");
  return out;
}
