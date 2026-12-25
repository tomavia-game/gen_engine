import type { ServerDeps } from "../deps";
import { REVISION_FAILED, recordPublished } from "../jobs/revise";
import { FAILED_MESSAGE } from "../jobs/run";
import type { Storage, StoredGame, StoredJob } from "../storage/types";
import { clearRevising, endRevisionJob } from "./end";

// Longer than the worker's timeout in infra/stack.yaml, or a job that is still running reads as dead.
export const STALE_JOB_MS = 17 * 60_000;
export const RESERVED_STALE_MS = 5 * 60_000;

export const isRunningJob = (job: StoredJob) => job.status === "running" || job.status === "needs_shots";

export const isStaleJob = (job: StoredJob, now = Date.now()) =>
  isRunningJob(job) && now - job.updatedAt > (job.revisionReserved ? RESERVED_STALE_MS : STALE_JOB_MS);

export async function publishedBy(storage: Storage, job: StoredJob): Promise<{ version: number; changes?: string[] } | null> {
  const rev = job.revision;
  if (!rev || job.revisionReserved) return null;
  const game = await storage.getGame(rev.gameId);
  if (!game) return null;
  const entry = game.revisions?.history.find((h) => h.jobId === job.id);
  if (entry) return { version: entry.version, changes: entry.changes };
  const made = game.history?.find((h) => h.reason === "revised" && h.at >= job.createdAt);
  return made ? { version: made.version } : null;
}

export async function failStaleJob(deps: Pick<ServerDeps, "storage">, job: StoredJob): Promise<StoredJob> {
  if (job.revision) {
    const published = await publishedBy(deps.storage, job);
    if (published) {
      await recordPublished(deps, job, published);
      await endRevisionJob(deps, job, {
        status: "done",
        outcome: "published",
        extra: { version: published.version, ...(published.changes?.length ? { changes: published.changes } : {}) },
        ...(published.changes?.length ? { changes: published.changes } : {}),
        refund: false,
      });
      return (await deps.storage.getJob(job.id)) ?? job;
    }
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

export async function activeRevision(deps: ServerDeps, game: Pick<StoredGame, "id" | "revisingJobId">): Promise<StoredJob | null> {
  if (!game.revisingJobId) return null;
  let job = await deps.storage.getJob(game.revisingJobId);
  if (job && isStaleJob(job)) job = await failStaleJob(deps, job);
  if (job && isRunningJob(job)) return job;
  await clearRevising(deps.storage, game.id, game.revisingJobId);
  return null;
}
