import type { GameBundle, JobCost } from "./api";
import type { MatureTheme } from "./vocab";
import type { BuildRecord, PipelineHost } from "./pipeline";
import type { VerifyReport } from "./verify";

export const REVISION_NEVER_CUT = {
  alreadyNamed: 3, missing: 3, truth: 3, retuned: 3, balance: 4, keptStrength: 1, settles: 5, notRebuilt: 1, review: 1, map: 1, notDone: 3,
} as const;
const NEVER_CUT_MAX = Object.values(REVISION_NEVER_CUT).reduce((a, b) => a + b, 0);

export const REVISION_LIMITS = {
  perGame: 3,
  jobsPerGame: 9,
  promptChars: 400,
  attemptsPerDay: 8,
  changeLines: 8,
  changeLinesMax: Math.max(8, NEVER_CUT_MAX + 1) as number,
  changeChars: 200,
} as const;

export function capChangeLines(lines: readonly string[], o: { always?: readonly string[]; max?: number; chars?: number } = {}): string[] {
  const max = o.max ?? REVISION_LIMITS.changeLines;
  const chars = o.chars ?? REVISION_LIMITS.changeChars;
  const seen = new Set<string>();
  const clean = (xs: readonly string[]) => xs
    .map((l) => l.trim())
    .map((l) => (l.length <= chars ? l : `${l.slice(0, chars - 1).replace(/[\s,;:]+\S*$/, "")}…`))
    .filter((l) => l && !seen.has(l) && (seen.add(l), true));
  const always = clean(o.always ?? []);
  const ordinary = clean(lines);
  const room = max - always.length;
  if (ordinary.length <= Math.max(0, room)) return [...always, ...ordinary];
  const kept = Math.max(0, room - 1);
  const more = ordinary.length - kept;
  return [...always, ...ordinary.slice(0, kept), `And ${more} more ${more === 1 ? "change" : "changes"}.`];
}

export const REVISION_AREAS = ["text", "balance", "enemies", "items", "missions", "places", "look"] as const;
export type RevisionArea = (typeof REVISION_AREAS)[number];

export type RevisionOutcome = "published" | "refused" | "unsupported" | "unchanged" | "unproven" | "failed";

export const REVISION_COUNTED: readonly RevisionOutcome[] = ["published"];

export const revisionCounts = (outcome: RevisionOutcome): boolean => REVISION_COUNTED.includes(outcome);

export interface ReviseGameRequest {
  editToken: string;
  prompt: string;
}

export interface RevisionEntry {
  n: number;
  at: number;
  prompt: string;
  version: number;
  changes: string[];
  areas?: RevisionArea[];
  outcome?: RevisionOutcome;
  reason?: string;
}

export interface RevisionInfo {
  used: number;
  limit: number;
  history: RevisionEntry[];
  activeJobId?: string;
  attempts?: number;
  attemptLimit?: number;
}

export interface JobRevision {
  gameId: string;
  n: number;
  outcome?: RevisionOutcome;
  changes?: string[];
  version?: number;
  superseded?: boolean;
  suggestions?: string[];
  counted?: boolean;
}

export interface RevisionInput {
  jobId: string;
  gameId: string;
  prompt: string;
  bundle: GameBundle;
  n: number;
  mature?: boolean;
  earlier?: string[];
}

export interface RevisionOutput {
  outcome: Exclude<RevisionOutcome, "failed">;
  areas: RevisionArea[];
  bundle?: GameBundle;
  report?: VerifyReport;
  changes: string[];
  reason?: string;
  suggestions?: string[];
  reference?: import("./reference").ReferenceCard;
  mature?: MatureTheme[];
  worked?: boolean;
  preexisting?: boolean;
  uncounted?: boolean;
  record?: BuildRecord;
  cost: JobCost;
  stats?: {
    ms: number;
    editCalls: number;
    ladder?: string;
    newSlots?: number;
  };
}

export type RunRevision = (input: RevisionInput, host: PipelineHost) => Promise<RevisionOutput>;
