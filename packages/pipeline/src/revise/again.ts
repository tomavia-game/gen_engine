/**
 * The second attempt of a revision whose playtest could not finish the edit (GitHub #192; the round's lead:
 * "one more attempt before giving up: feed the playtest's finding back into one rewrite of the changed sections,
 * then prove again"). run.ts decides when; this file holds what the second rewrite is told and the record of it.
 *
 * The finding is plain facts from the first run's own record: the repair ladder's lines (what each full run found,
 * the steps it took, what it cut) and the blocking issues of the report or of the failure. Times and decimal
 * measurements are left out (the edit prompts carry no raw numbers); the creator's words never come back here,
 * only the engine's own lines.
 */
import type { GameSpec } from "@gen/spec";
import { PipelineError } from "../errors";
import { blocking } from "../stages/fixes";
import type { RepairResult } from "../stages/repair";

/** At most this many lines of finding go into the prompt, each at most LINE_MAX characters. */
const LINES_MAX = 12;
const LINE_MAX = 220;

/** What the operator's record says of the second attempt. */
export interface SecondAttempt {
  /** Whether the second rewrite ran (false: no time left for a rewrite and a full verification). */
  ran: boolean;
  /** The first attempt's ending, which the creator reads when the second fails too. */
  first: string;
  /** The finding given to the second rewrite. */
  finding: string[];
  /** Rewrite calls of the second attempt. */
  calls?: number;
  /** How the second attempt ended ("published", or the ending it would have had). */
  outcome?: string;
  reason?: string;
}

/** A line of the ladder or of a report, without times and decimal measurements. */
function plain(line: string): string {
  return line
    .replace(/:\s*\d+(\.\d+)?s,/g, ":")
    .replace(/\s*\(seed -?\d+\)/g, "")
    .replace(/\s+at x -?\d+(\.\d+)?, y -?\d+(\.\d+)?/g, "")
    .replace(/\s+after \d+(\.\d+)?s of play/g, "")
    .replace(/\b\d+\.\d+s?\b|\b\d+(\.\d+)?s\b/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, LINE_MAX);
}

/** The facts of a failed first verification, from what it threw or what it returned. */
export function playtestFinding(o: { error?: PipelineError; rr?: RepairResult; cutNew?: string[]; verdict?: string }): string[] {
  const out: string[] = [];
  const ladder = (o.rr?.ladder ?? (o.error?.detail?.ladder as RepairResult["ladder"] | undefined)) ?? undefined;
  for (const r of ladder?.runs ?? []) out.push(`Playtest run ${r}`);
  if (ladder?.steps?.length) out.push(`To finish the game the repair had to take these steps: ${ladder.steps.join(", ")}.`);
  for (const c of ladder?.cut ?? []) out.push(`The repair cut: ${c}`);
  if (o.cutNew?.length) out.push(`What this change added and the repair had to cut: ${o.cutNew.join(", ")}.`);
  const issues = o.rr ? blocking(o.rr.report).map((i) => `${i.code} ${i.path}: ${i.message}`) : (o.error?.detail?.issues ?? []);
  for (const i of issues) out.push(`Problem found: ${i}`);
  if (o.verdict) out.push(`Result: ${o.verdict}`);
  if (!out.length && o.error) out.push(`The playtest could not keep the game playable: ${o.error.message}`);
  return [...new Set(out.map(plain).filter(Boolean))].slice(0, LINES_MAX);
}

/** The paragraph the second rewrite reads, after the request: what the playtest found and what to change. */
export function feedbackParagraph(finding: readonly string[]): string {
  return [
    "Your first version of this change is already in the entries below. Our playtest played it and could not finish the game with it. What the playtest found:",
    ...finding.map((l) => `- ${l}`),
    "Change only what this request added, so that the player can finish it: a puzzle that can be solved with what the player has at that point, a mission whose target exists and can be reached, a jump inside the player's reach, a new place joined to the places around it. Keep everything else exactly as it is, and keep what the request asked for.",
  ].join("\n");
}

/** The things a request adds that a playtest can finish or cut: quests and missions, places, fighters, people, items. */
const things = (s: GameSpec) => [...s.quests.map((q) => ({ id: q.id, name: q.title })), ...s.regions, ...s.enemies, ...s.bosses, ...s.npcs, ...s.items];

/** Ids of those things `after` has and `before` lacks: what a rewrite added (the stored game rebuilds to itself, run.ts rebuildGate). */
export function addedIds(before: GameSpec, after: GameSpec): string[] {
  const had = new Set(things(before).map((x) => x.id));
  return [...new Set(things(after).map((x) => x.id).filter((id) => !had.has(id)))];
}

/** What the rewrite added that the verified game no longer has, as "name (id)". */
export function cutAdded(before: GameSpec, written: GameSpec, verified: GameSpec): string[] {
  const now = new Set(things(verified).map((x) => x.id));
  return addedIds(before, written).filter((id) => !now.has(id)).map((id) => {
    const name = things(written).find((x) => x.id === id)?.name;
    return name && name !== id ? `${name} (${id})` : id;
  });
}

/**
 * What the published game had, the rewrite kept, and the verified game no longer has, as "name (id)": content the
 * repairs cut to get the edit through. Nobody asked for that, so the edit is not published with it (GitHub #192).
 */
export function cutStored(before: GameSpec, written: GameSpec, verified: GameSpec): string[] {
  const kept = new Set(things(written).map((x) => x.id));
  const now = new Set(things(verified).map((x) => x.id));
  return things(before).filter((x) => kept.has(x.id) && !now.has(x.id)).map((x) => (x.name && x.name !== x.id ? `${x.name} (${x.id})` : x.id));
}
