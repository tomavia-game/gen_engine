/**
 * Whether a game has a revision running now (docs/feedback/streams/e-revise.md).
 *
 * `StoredGame.revisingJobId` names the revision job while it runs. Other routes refuse to
 * change a game while it is set (stream D's controls route answers 409), so it must never
 * outlive its job: the worker clears it when the job ends, and `activeRevision` clears it
 * whenever it finds the job gone, ended or dead. Call it instead of reading the field.
 */
import type { ServerDeps } from "../deps";
import { REVISION_FAILED, endRevision } from "../jobs/revise";
import { FAILED_MESSAGE } from "../jobs/run";
import type { StoredGame, StoredJob } from "../storage/types";

/** A running job that has not been updated for this long is treated as dead (worker timeout is 15 min). */
export const STALE_JOB_MS = 17 * 60_000;

export const isRunningJob = (job: StoredJob) => job.status === "running" || job.status === "needs_shots";

export const isStaleJob = (job: StoredJob, now = Date.now()) => isRunningJob(job) && now - job.updatedAt > STALE_JOB_MS;

/** Marks a dead running job failed and stores it. A revision's game was never touched by it. */
export async function failStaleJob(deps: Pick<ServerDeps, "storage">, job: StoredJob): Promise<StoredJob> {
  const failed: StoredJob = job.revision
    ? { ...job, status: "failed", error: REVISION_FAILED, revision: { ...job.revision, outcome: "failed" }, updatedAt: Date.now() }
    : { ...job, status: "failed", error: FAILED_MESSAGE, updatedAt: Date.now() };
  await deps.storage.putJob(failed);
  return failed;
}

/**
 * The revision job running on this game now, or null. When the game names a job that is
 * gone, has ended, or is dead by the STALE_JOB_MS rule (the same rule as GET /api/jobs/:id),
 * the job is marked failed if it was dead, its lock is given back and the game's
 * `revisingJobId` is cleared, so nothing keeps refusing changes to the game. Never throws
 * for a stale field; storage errors on reading propagate.
 */
export async function activeRevision(deps: ServerDeps, game: Pick<StoredGame, "id" | "revisingJobId">): Promise<StoredJob | null> {
  if (!game.revisingJobId) return null;
  let job = await deps.storage.getJob(game.revisingJobId);
  if (job && isStaleJob(job)) job = await failStaleJob(deps, job);
  if (job && isRunningJob(job)) return job;
  await endRevision(deps, job ?? ({ id: game.revisingJobId, revision: { gameId: game.id, n: 0 } } as StoredJob));
  return null;
}
