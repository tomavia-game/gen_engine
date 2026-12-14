/**
 * The edit count of a game and the one way a revision job ends
 * (docs/feedback/streams/e-revise.md, "The limit under concurrency"; code-review-1 Major 3
 * and 5, minor 2).
 *
 * The count does not live on the game record: several streams write that record with a
 * condition on its version only, and reads are not consistent, so an older copy could put an
 * old count back. It lives in the storage's atomic counters, which every adapter updates
 * atomically and reads consistently:
 *   revused#<gameId>  edits used: +1 in the route when a job is created, -1 once when the job
 *                     ends in a way that does not count (`refundable`)
 *   revjobs#<gameId>  revision jobs ever started for the game (REVISION_LIMITS.jobsPerGame)
 *   revend#<jobId>    the claim on ending a job: the one caller that moves it from 0 to 1 ends
 *                     the job (gives the lock back, settles the count, clears the game's
 *                     `revisingJobId`, writes the job's end); everyone else does nothing
 *
 * A game revised before the counters existed has `revisions.used` on its record. Reads report
 * the larger of the two, and the route seeds the counter from the record (under the lock)
 * before it takes an edit, so nothing resets.
 */
import { REVISION_LIMITS, type JobFailure, type JobRevision, type RevisionOutcome } from "@gen/spec";
import type { ServerDeps } from "../deps";
import type { Storage, StoredGame, StoredJob } from "../storage/types";
import { releaseRevisionLock } from "./lock";

/** Ten years: the counters must outlive a game's editing life. Both adapters set the expiry once, on the first write. */
export const REVISION_COUNT_TTL_SECONDS = 10 * 365 * 86_400;
/** The end claim only has to outlive the job (and the stale rule). */
const END_TTL_SECONDS = 2 * 86_400;

export const usedCounter = (gameId: string) => `revused#${gameId}`;
export const jobsCounter = (gameId: string) => `revjobs#${gameId}`;
export const endClaim = (jobId: string) => `revend#${jobId}`;

/** Edits used by a game: the counter, or the record's count from before the counter existed when that is larger. */
export async function editsUsed(storage: Storage, game: Pick<StoredGame, "id" | "revisions">): Promise<number> {
  return Math.max(await storage.getCounter(usedCounter(game.id)), game.revisions?.used ?? 0);
}

/** Revision jobs ever started for a game. */
export const revisionJobsStarted = (storage: Storage, gameId: string) => storage.getCounter(jobsCounter(gameId));

/**
 * Brings the counter up to a count kept on the record before the counter existed. Call
 * under the game's revision lock, so no other request takes an edit meanwhile.
 */
export async function seedEditsUsed(storage: Storage, game: Pick<StoredGame, "id" | "revisions">): Promise<void> {
  const legacy = game.revisions?.used ?? 0;
  if (legacy <= 0) return;
  const cur = await storage.getCounter(usedCounter(game.id));
  if (cur < legacy) await storage.addToCounter(usedCounter(game.id), legacy - cur, REVISION_COUNT_TTL_SECONDS);
}

/** The failure classes that are our fault (engine, provider, storage): their edit is given back. */
const FAULTS: ReadonlySet<JobFailure["kind"]> = new Set(["model", "timeout", "storage", "internal", "refused"]);

/**
 * Whether a job that ended this way gives its edit back (design-review-1 ruling 17,
 * code-review-1 Major 5): a fault ("failed" with a fault class, or dropped because the game
 * moved on: `superseded`), or a request the pipeline turned away before any work
 * ("unsupported", "refused"). "published", "unproven" and "unchanged" keep the count. A
 * "failed" ending whose failure is classed "unproven" (the game was written but could not be
 * proved) keeps it too: the work was done.
 */
export function refundable(outcome: RevisionOutcome, opts: { failure?: JobFailure; superseded?: boolean } = {}): boolean {
  if (outcome === "unsupported" || outcome === "refused") return true;
  if (outcome !== "failed") return false;
  if (opts.superseded) return true;
  return !opts.failure || FAULTS.has(opts.failure.kind);
}

export interface RevisionEnd {
  status: "done" | "failed";
  outcome: RevisionOutcome;
  /** Player-facing reason when not published. */
  error?: string;
  /** Merged into job.revision (changes, version, suggestions). */
  extra?: Partial<JobRevision>;
  /** The job's "what changed" lines. */
  changes?: string[];
  failure?: JobFailure;
  /** Give the game's edit back (see `refundable`). */
  refund: boolean;
  /** Final cost, when known. */
  cost?: StoredJob["cost"];
}

/**
 * Ends a revision job, once. Only the caller that wins the job's end claim does anything;
 * it gives the lock back and settles the count before the job reads as ended (so a creator
 * who sees "done" can ask again at once), then writes the end with a write conditional on
 * the job still running, so a job declared failed never turns back to done. Returns whether
 * this caller ended the job. Never throws for the side effects; the claim itself may throw
 * (storage down), and then nobody has ended the job and a later stale check will.
 */
export async function endRevisionJob(deps: Pick<ServerDeps, "storage">, job: StoredJob, end: RevisionEnd): Promise<boolean> {
  const { storage } = deps;
  const rev = job.revision;
  if (!rev) return false;
  if ((await storage.addToCounter(endClaim(job.id), 1, END_TTL_SECONDS)) !== 1) return false;

  const lock = job.revisionLock ?? (await storage.getJob(job.id))?.revisionLock;
  try {
    if (lock !== undefined) await releaseRevisionLock(storage, rev.gameId, lock);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not release its lock`, err);
  }
  try {
    if (end.refund) await storage.addToCounter(usedCounter(rev.gameId), -1, REVISION_COUNT_TTL_SECONDS);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not give its edit back`, err);
  }
  await clearRevising(storage, rev.gameId, job.id);

  try {
    const cur = (await storage.getJob(job.id)) ?? job;
    const next: StoredJob = { ...cur, status: end.status, updatedAt: Date.now(), revision: { ...cur.revision!, outcome: end.outcome, ...end.extra } };
    if (end.status === "done") next.pct = 100;
    if (end.error) next.error = end.error;
    if (end.changes?.length) next.changes = end.changes;
    if (end.failure) next.failure = end.failure;
    if (end.cost) next.cost = end.cost;
    if (end.refund) next.revisionRefunded = true;
    delete next.revisionLock;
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

/** Whether a revision job has been ended (or is being ended) by someone: a worker must not publish then. */
export async function revisionEnded(storage: Storage, jobId: string): Promise<boolean> {
  if ((await storage.getCounter(endClaim(jobId))) > 0) return true;
  const j = await storage.getJob(jobId);
  return !j || (j.status !== "running" && j.status !== "needs_shots");
}

/** Clears the game's `revisingJobId` when it still names this job. Version-conditioned; never throws. */
export async function clearRevising(storage: Storage, gameId: string, jobId: string): Promise<void> {
  try {
    for (let i = 0; i < 8; i++) {
      const g = await storage.getGame(gameId);
      if (!g || g.revisingJobId !== jobId) return;
      const next = { ...g };
      delete next.revisingJobId;
      if (await storage.putGameIf(next, g.version)) return;
    }
  } catch (err) {
    console.error(`[gen/server] revision job ${jobId}: could not clear the game's running revision`, err);
  }
}

/** The per-game ceilings, for the route. */
export const overEdits = (used: number) => used >= REVISION_LIMITS.perGame;
export const overJobs = (started: number) => started >= REVISION_LIMITS.jobsPerGame;
