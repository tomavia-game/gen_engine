/**
 * The edit count of a game and the one way a revision job ends
 * (docs/feedback/streams/e-revise.md, "The limit under concurrency"; code-review-1 Major 3
 * and 5, minor 2; code review 5, findings 1, 3 and 5).
 *
 * The count does not live on the game record: several streams write that record with a
 * condition on its version only, and reads are not consistent, so an older copy could put an
 * old count back. It lives in the storage's atomic counters, which every adapter updates
 * atomically and reads consistently:
 *   revjobs#<gameId>       revision jobs ever started for the game (REVISION_LIMITS.jobsPerGame).
 *                          The value a job takes is its slot.
 *   revslot#<gameId>#<k>   the edit of the job in slot k: 1 while that job holds an edit, 0 before
 *                          the route takes it and after the job gives it back
 *   revused#<gameId>       edits of jobs from before slots (and the seed from an old record);
 *                          no new job adds to it
 *   revend#<jobId>         the claim on ending a job: the one caller that moves it from 0 to 1 ends
 *                          the job (gives the lock back, settles the count, clears the game's
 *                          `revisingJobId`, writes the job's end); everyone else does nothing
 * Edits used = revused (or the old record's count, when larger) + the sum of the slots.
 *
 * Why slots (code review 5, finding 3): a job's edit is a counter of its own, so whether the job
 * holds one can always be read back. The route writes the job first (reserved: the worker never
 * runs it), then takes the edit on its slot, then makes the job runnable; whoever ends the job
 * sets its slot back to 0 when the ending gives the edit back. A death at any step therefore
 * leaves either nothing taken or a job that the stale rule ends (revise/active.ts), and that
 * ending reads the slot instead of guessing: no edit is lost and none is given twice. The limit
 * stays atomic: a request adds 1 to its own slot and then reads the sum, so of two requests at
 * once the later adder always sees both.
 *
 * A game revised before the counters existed has `revisions.used` on its record. Reads report
 * the larger of that and `revused`, and the route seeds `revused` from the record (under the
 * lock) before it takes an edit, so nothing resets.
 */
import { REVISION_LIMITS, revisionCounts, type JobFailure, type JobRevision, type RevisionOutcome, type RevisionOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import type { Storage, StoredGame, StoredJob } from "../storage/types";
import { updateGame } from "../games";
import { releaseRevisionLock } from "./lock";

/** Ten years: the counters must outlive a game's editing life. Both adapters set the expiry once, on the first write. */
export const REVISION_COUNT_TTL_SECONDS = 10 * 365 * 86_400;
/** The end claim only has to outlive the job (and the stale rule). */
const END_TTL_SECONDS = 2 * 86_400;

export const usedCounter = (gameId: string) => `revused#${gameId}`;
export const jobsCounter = (gameId: string) => `revjobs#${gameId}`;
export const endClaim = (jobId: string) => `revend#${jobId}`;
export const slotCounter = (gameId: string, slot: number) => `revslot#${gameId}#${slot}`;

/** Edits held by the game's slotted jobs: the sum of `revslot#<gameId>#1..k`, k the jobs started (at most jobsPerGame). */
async function slotsUsed(storage: Storage, gameId: string): Promise<number> {
  const started = Math.min(await storage.getCounter(jobsCounter(gameId)), REVISION_LIMITS.jobsPerGame);
  const held = await Promise.all(Array.from({ length: Math.max(0, started) }, (_, i) => storage.getCounter(slotCounter(gameId, i + 1))));
  return held.reduce((a, b) => a + b, 0);
}

/**
 * Edits used by a game: the jobs' slots, plus the count from before slots (`revused`, or the
 * record's count from before any counter existed when that is larger).
 */
export async function editsUsed(storage: Storage, game: Pick<StoredGame, "id" | "revisions">): Promise<number> {
  const legacy = Math.max(await storage.getCounter(usedCounter(game.id)), game.revisions?.used ?? 0);
  // One rule for old entries too (2026-12-14): an edit that did not publish holds no edit, whenever it was made.
  // Under the rule deployed until then an unproven or unchanged edit kept its slot and was listed in the history
  // with its outcome; each such entry is one held count that is taken off here. Since then an edit that does not
  // publish gives its slot back and is not listed, so nothing is taken off twice.
  const oldUnpublished = (game.revisions?.history ?? []).filter((h) => h.outcome !== undefined && h.outcome !== "published").length;
  return Math.max(0, legacy + (await slotsUsed(storage, game.id)) - oldUnpublished);
}

/**
 * Gives a job's edit back. A slotted job sets its slot to 0 when it holds 1, so it is right
 * whether or not the route got as far as taking the edit; only the winner of the end claim
 * calls this, and the route that takes the edit is gone by then (or is the caller), so the read
 * and the write cannot interleave with another change of the slot. A job from before slots
 * gives back on `revused`.
 */
async function giveEditBack(storage: Storage, gameId: string, slot: number | undefined): Promise<void> {
  if (slot === undefined) {
    await storage.addToCounter(usedCounter(gameId), -1, REVISION_COUNT_TTL_SECONDS);
    return;
  }
  const held = await storage.getCounter(slotCounter(gameId, slot));
  if (held > 0) await storage.addToCounter(slotCounter(gameId, slot), -held, REVISION_COUNT_TTL_SECONDS);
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

/**
 * Whether the pipeline did paid edit work before its outcome (code review 5, finding 1). The
 * pipeline's own `worked` wins when present; an older pipeline is read from its stats: any
 * rewrite call, or a repair ladder that ran (a playtest of the changed game).
 */
export function revisionWorked(out: Pick<RevisionOutput, "worked" | "stats">): boolean {
  if (out.worked !== undefined) return out.worked;
  return (out.stats?.editCalls ?? 0) > 0 || !!out.stats?.ladder;
}

/**
 * Whether the ending came from a fault the game had before the edit, which never costs the
 * creator an edit (the lead's ruling). The pipeline's `preexisting` wins when present; before it
 * existed the pipeline said so only in the reason ("... this did not use an edit."), and a reason
 * that tells the creator so is honoured.
 */
export function revisionPreexisting(out: Pick<RevisionOutput, "preexisting" | "reason">): boolean {
  if (out.preexisting !== undefined) return out.preexisting;
  return /\bdid not use (an|one of your) edits?\b/i.test(out.reason ?? "");
}

/**
 * Whether a job that ended this way gives its edit back. The one rule (the round lead's reading of
 * the owner's "max 3 edit prompts per game", 2026-12-14, replacing design-review-1 ruling 17 and
 * code review 5 finding 1): only a published revision uses an edit, so every other ending gives it
 * back. The rule is the server's own: `worked`, `preexisting` and `uncounted` from the pipeline are
 * accepted for the record and do not change the answer.
 */
export function refundable(outcome: RevisionOutcome, _o: { worked?: boolean; preexisting?: boolean; uncounted?: boolean } = {}): boolean {
  return !revisionCounts(outcome);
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

/** Whether a revision job has been ended (or is being ended) by someone: a worker must not publish then. */
export async function revisionEnded(storage: Storage, jobId: string): Promise<boolean> {
  if ((await storage.getCounter(endClaim(jobId))) > 0) return true;
  const j = await storage.getJob(jobId);
  return !j || (j.status !== "running" && j.status !== "needs_shots");
}

/** Clears the game's `revisingJobId` when it still names this job (a conditional write, games.ts). Never throws. */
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

/** The per-game ceilings, for the route. */
export const overEdits = (used: number) => used >= REVISION_LIMITS.perGame;
export const overJobs = (started: number) => started >= REVISION_LIMITS.jobsPerGame;
