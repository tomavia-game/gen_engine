/**
 * Whether a game has a revision running now (docs/feedback/streams/e-revise.md).
 *
 * `StoredGame.revisingJobId` names the revision job while it runs. Other routes refuse to
 * change a game while it is set (stream D's controls route answers 409), so it must never
 * outlive its job: the job's end clears it (revise/end.ts), and `activeRevision` clears it
 * whenever it finds the job gone, ended or dead. Call it instead of reading the field.
 */
import type { ServerDeps } from "../deps";
import { REVISION_FAILED } from "../jobs/revise";
import { FAILED_MESSAGE } from "../jobs/run";
import type { StoredGame, StoredJob } from "../storage/types";
import { clearRevising, endRevisionJob } from "./end";

/** A running job that has not been updated for this long is treated as dead (worker timeout is 15 min). */
export const STALE_JOB_MS = 17 * 60_000;

export const isRunningJob = (job: StoredJob) => job.status === "running" || job.status === "needs_shots";

export const isStaleJob = (job: StoredJob, now = Date.now()) => isRunningJob(job) && now - job.updatedAt > STALE_JOB_MS;

/**
 * Marks a dead running job failed and returns it as stored. A revision job is ended through
 * `endRevisionJob`, so its lock is given back and its edit returned exactly once, however
 * many callers find it dead at once (and if the worker finishes after all, it does nothing).
 */
export async function failStaleJob(deps: Pick<ServerDeps, "storage">, job: StoredJob): Promise<StoredJob> {
  if (job.revision) {
    await endRevisionJob(deps, job, {
      status: "failed",
      outcome: "failed",
      error: REVISION_FAILED,
      failure: { stage: job.stages.find((s) => s.status === "running")?.id ?? "intake", kind: "timeout", error: "TimeoutError", seconds: Math.round((Date.now() - job.createdAt) / 1000) },
      refund: true,
    });
    return (await deps.storage.getJob(job.id)) ?? job;
  }
  const failed: StoredJob = { ...job, status: "failed", error: FAILED_MESSAGE, updatedAt: Date.now() };
  await deps.storage.putJob(failed, { ifStatus: job.status });
  return (await deps.storage.getJob(job.id)) ?? failed;
}

/**
 * The revision job running on this game now, or null. When the game names a job that is
 * gone, has ended, or is dead by the STALE_JOB_MS rule (the same rule as GET /api/jobs/:id),
 * a dead job is ended (failed, lock and edit given back once) and the game's `revisingJobId`
 * is cleared, so nothing keeps refusing changes to the game.
 */
export async function activeRevision(deps: ServerDeps, game: Pick<StoredGame, "id" | "revisingJobId">): Promise<StoredJob | null> {
  if (!game.revisingJobId) return null;
  let job = await deps.storage.getJob(game.revisingJobId);
  if (job && isStaleJob(job)) job = await failStaleJob(deps, job);
  if (job && isRunningJob(job)) return job;
  await clearRevising(deps.storage, game.id, game.revisingJobId);
  return null;
}
