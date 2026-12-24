import { REVISION_LIMITS, revisionCounts, type JobFailure, type JobRevision, type RevisionOutcome, type RevisionOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import type { Storage, StoredGame, StoredJob } from "../storage/types";
import { updateGame } from "../games";
import { releaseRevisionLock } from "./lock";

export const REVISION_COUNT_TTL_SECONDS = 10 * 365 * 86_400;
const END_TTL_SECONDS = 2 * 86_400;

export const usedCounter = (gameId: string) => `revused#${gameId}`;
export const jobsCounter = (gameId: string) => `revjobs#${gameId}`;
export const endClaim = (jobId: string) => `revend#${jobId}`;
export const slotCounter = (gameId: string, slot: number) => `revslot#${gameId}#${slot}`;

async function slotsUsed(storage: Storage, gameId: string): Promise<number> {
  const started = Math.min(await storage.getCounter(jobsCounter(gameId)), REVISION_LIMITS.jobsPerGame);
  const held = await Promise.all(Array.from({ length: Math.max(0, started) }, (_, i) => storage.getCounter(slotCounter(gameId, i + 1))));
  return held.reduce((a, b) => a + b, 0);
}

export async function editsUsed(storage: Storage, game: Pick<StoredGame, "id" | "revisions">): Promise<number> {
  const legacy = Math.max(await storage.getCounter(usedCounter(game.id)), game.revisions?.used ?? 0);
  const oldUnpublished = (game.revisions?.history ?? []).filter((h) => h.outcome !== undefined && h.outcome !== "published").length;
  return Math.max(0, legacy + (await slotsUsed(storage, game.id)) - oldUnpublished);
}

async function giveEditBack(storage: Storage, gameId: string, slot: number | undefined): Promise<void> {
  if (slot === undefined) {
    await storage.addToCounter(usedCounter(gameId), -1, REVISION_COUNT_TTL_SECONDS);
    return;
  }
  const held = await storage.getCounter(slotCounter(gameId, slot));
  if (held > 0) await storage.addToCounter(slotCounter(gameId, slot), -held, REVISION_COUNT_TTL_SECONDS);
}

export const revisionJobsStarted = (storage: Storage, gameId: string) => storage.getCounter(jobsCounter(gameId));

export async function seedEditsUsed(storage: Storage, game: Pick<StoredGame, "id" | "revisions">): Promise<void> {
  const legacy = game.revisions?.used ?? 0;
  if (legacy <= 0) return;
  const cur = await storage.getCounter(usedCounter(game.id));
  if (cur < legacy) await storage.addToCounter(usedCounter(game.id), legacy - cur, REVISION_COUNT_TTL_SECONDS);
}

export function revisionWorked(out: Pick<RevisionOutput, "worked" | "stats">): boolean {
  if (out.worked !== undefined) return out.worked;
  return (out.stats?.editCalls ?? 0) > 0 || !!out.stats?.ladder;
}

export function revisionPreexisting(out: Pick<RevisionOutput, "preexisting" | "reason">): boolean {
  if (out.preexisting !== undefined) return out.preexisting;
  return /\bdid not use (an|one of your) edits?\b/i.test(out.reason ?? "");
}

export function refundable(outcome: RevisionOutcome, _o: { worked?: boolean; preexisting?: boolean; uncounted?: boolean } = {}): boolean {
  return !revisionCounts(outcome);
}

export interface RevisionEnd {
  status: "done" | "failed";
  outcome: RevisionOutcome;
  error?: string;
  extra?: Partial<JobRevision>;
  changes?: string[];
  failure?: JobFailure;
  refund: boolean;
  cost?: StoredJob["cost"];
}

export async function endRevisionJob(deps: Pick<ServerDeps, "storage">, job: StoredJob, end: RevisionEnd): Promise<boolean> {
  const { storage } = deps;
  const rev = job.revision;
  if (!rev) return false;
  if ((await storage.addToCounter(endClaim(job.id), 1, END_TTL_SECONDS)) !== 1) return false;

  const stored = job.revisionLock === undefined || job.revisionSlot === undefined ? await storage.getJob(job.id) : null;
  const lock = job.revisionLock ?? stored?.revisionLock;
  const slot = job.revisionSlot ?? stored?.revisionSlot;
  try {
    if (lock !== undefined) await releaseRevisionLock(storage, rev.gameId, lock);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not release its lock`, err);
  }
  try {
    if (end.refund) await giveEditBack(storage, rev.gameId, slot);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not give its edit back`, err);
  }
  await clearRevising(storage, rev.gameId, job.id);

  try {
    const cur = (await storage.getJob(job.id)) ?? job;
    const next: StoredJob = { ...cur, status: end.status, updatedAt: Date.now(), revision: { ...cur.revision!, outcome: end.outcome, counted: !end.refund, ...end.extra } };
    if (end.status === "done") next.pct = 100;
    if (end.error) next.error = end.error;
    if (end.changes?.length) next.changes = end.changes;
    if (end.failure) next.failure = end.failure;
    if (end.cost) next.cost = end.cost;
    if (end.refund) next.revisionRefunded = true;
    delete next.revisionLock;
    delete next.revisionReserved;
    const failedRun = end.status === "failed" && (end.outcome === "failed" || end.outcome === "unproven");
    next.stages = cur.stages.map((s) => ({
      ...s,
      status: s.status === "pending" ? "skipped" : s.status === "running" ? (failedRun ? "failed" : "done") : s.status,
    }));
    if (!(await storage.putJob(next, { ifStatus: cur.status === "needs_shots" ? "needs_shots" : "running" }))) {
      console.error(`[gen/server] revision job ${job.id}: it was no longer running when it ended`);
    }
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not record its end`, err);
  }
  return true;
}

export async function revisionEnded(storage: Storage, jobId: string): Promise<boolean> {
  if ((await storage.getCounter(endClaim(jobId))) > 0) return true;
  const j = await storage.getJob(jobId);
  return !j || (j.status !== "running" && j.status !== "needs_shots");
}

export async function clearRevising(storage: Storage, gameId: string, jobId: string): Promise<void> {
  try {
    await updateGame({ storage }, gameId, (g) => {
      if (g.revisingJobId !== jobId) return null;
      delete g.revisingJobId;
      return g;
    });
  } catch (err) {
    console.error(`[gen/server] revision job ${jobId}: could not clear the game's running revision`, err);
  }
}

export const overEdits = (used: number) => used >= REVISION_LIMITS.perGame;
export const overJobs = (started: number) => started >= REVISION_LIMITS.jobsPerGame;
