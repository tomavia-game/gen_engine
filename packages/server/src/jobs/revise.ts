/**
 * The revision job (docs/feedback/streams/e-revise.md, "The worker"): runs
 * `pipeline.runRevision` on a finished game and, when the changed game was proved,
 * publishes it as the game's next version through stream F's `publishVersion`, onto the
 * version it was built from (`expectedVersion`).
 *
 * The edit was already counted by the route (revise/end.ts). The job gives it back once,
 * when it ends in a way that does not count (`refundable`): a fault, a revision dropped
 * because the game moved on, a request the pipeline turned away before any paid work, or an
 * ending caused by a fault the game had before the edit. The job
 * is ended by exactly one writer (`endRevisionJob`): this worker, or the stale check when the
 * worker took too long. Only "published" changes the game's version or files; every ending
 * that uses the edit adds a history entry. Never throws, like runJob: an async Lambda
 * invoke must not be retried into a second paid run.
 */
import type { BuildRecord } from "@gen/spec";
import { failureDetail, saveBuildRecord } from "./record";
import {
  REVISION_LIMITS,
  type GameBundle,
  type JobFailure,
  type JobRevision,
  type MatureTheme,
  type ReferenceCard,
  type RevisionEntry,
  type RevisionOutcome,
  type RevisionOutput,
  type StageId,
} from "@gen/spec";
import type { ServerDeps } from "../deps";
import { PublishError, publishVersion } from "../publish";
import { endRevisionJob, refundable, revisionEnded, revisionPreexisting, revisionWorked } from "../revise/end";
import { releaseRevisionLock } from "../revise/lock";
import { updateGame } from "../games";
import type { StoredGame, StoredJob, StoredRevisionEntry } from "../storage/types";
import { classifyFailure } from "./failure";
import { JobHost } from "./host";

export const REVISION_FAILED = "Something went wrong while changing your game. Your game is unchanged. Please try again.";
/** The route wrote the job but could not start it (storage trouble): nothing was taken (code review 5, findings 3 and 4). */
export const REVISION_NOT_STARTED = "We could not start your edit. Your game is unchanged and this did not use one of your edits. Please try again in a minute.";
export const REVISION_SUPERSEDED = "Your game was changed somewhere else while this edit ran, so this edit was dropped and did not use one of your edits. Your game is unchanged.";

/** What the creator reads when the pipeline gives no reason of its own. */
export const REVISION_REASONS: Record<Exclude<RevisionOutcome, "published">, string> = {
  refused: "We can't make that change to a game. Your game is unchanged.",
  unsupported: "The engine can't make that change yet. Your game is unchanged.",
  unchanged: "That request didn't change anything in the game, so your game is unchanged. Try saying exactly what should be different.",
  unproven: "We couldn't make that change and keep the game playable. Your game is unchanged.",
  failed: REVISION_FAILED,
};

/**
 * The pipeline caps the list once (capChangeLines): lines that say what was not done are never folded, so the list
 * may pass REVISION_LIMITS.changeLines. Kept as it is, up to the hard safety bound; never re-capped here.
 */
export const capChanges = (lines: string[]) => lines.slice(0, REVISION_LIMITS.changeLinesMax).map((l) => l.slice(0, REVISION_LIMITS.changeChars));

/**
 * Appends the history entry of a revision job, once: the entry carries the job id (server-only,
 * stripped before the creator sees it), and an entry already there for the job is left alone, so
 * the worker and the stale rule may both try. The count is not on the record (revise/end.ts); a
 * record from before the counters keeps its old `used` untouched. The write goes through
 * `updateGame` (conditioned on the record's write counter), so no writer holding an older copy
 * can drop it. Never throws.
 */
async function appendEntry(deps: Pick<ServerDeps, "storage">, gameId: string, jobId: string, entry: (g: StoredGame) => RevisionEntry): Promise<void> {
  try {
    await updateGame(deps, gameId, (g) => {
      const history: StoredRevisionEntry[] = g.revisions?.history ?? [];
      if (history.some((h) => h.jobId === jobId)) return null;
      return { ...g, revisions: { ...g.revisions, history: [...history, { ...entry(g), jobId }] } };
    });
  } catch (err) {
    console.error(`[gen/server] game ${gameId}: could not add a revision to its history`, err);
  }
}

/**
 * The history entry of a revision whose worker died after publishing (revise/active.ts
 * `publishedBy`): written by the stale rule when the worker did not get to it. The change lines
 * died with the worker, so the entry has none. Never throws.
 */
export async function recordPublished(deps: Pick<ServerDeps, "storage">, job: StoredJob, made: { version: number; changes?: string[] }): Promise<void> {
  const rev = job.revision!;
  await appendEntry(deps, rev.gameId, job.id, () => ({ n: rev.n, at: Date.now(), prompt: job.prompt, version: made.version, changes: made.changes ?? [] }));
}

/** What the worker read when the revision started: the game's version and the bundle file it was built from. */
interface Base {
  version: number;
  draftKey: string;
}

/** The game moved on since the revision started (another publish, a controls save). */
const moved = (g: StoredGame, base: Base) => g.version !== base.version || g.draftKey !== base.draftKey;

/**
 * The one call that publishes a revision, onto the version it was built from
 * (`expectedVersion`, design-review-1 ruling 5). Returns the version it made, or null when
 * the game moved on meanwhile (PublishError "stale": dropped, never retried). Only a
 * "contended" claim is retried once. Whether an old private draft stays private is
 * publishVersion's decision (ruling 10).
 */
async function publishRevision(
  deps: ServerDeps,
  input: { gameId: string; bundle: GameBundle; baseVersion: number; mature?: { themes: MatureTheme[] }; reference?: ReferenceCard },
): Promise<number | null> {
  const { gameId, bundle, baseVersion, mature, reference } = input;
  for (let attempt = 0; ; attempt++) {
    try {
      return (await publishVersion(deps, { gameId, bundle, reason: "revised", expectedVersion: baseVersion, ...(mature ? { mature } : {}), ...(reference ? { reference } : {}) })).version;
    } catch (err) {
      if (err instanceof PublishError && err.code === "stale") return null;
      if (!(err instanceof PublishError && err.code === "contended") || attempt === 1) throw err;
    }
  }
}

type Applied = { version: number } | { superseded: true } | { dead: true };

/** Publishes the proved bundle through publishVersion and adds the history entry. */
async function apply(deps: ServerDeps, job: StoredJob, base: Base, out: RevisionOutput & { bundle: GameBundle }): Promise<Applied> {
  const rev = job.revision!;
  // A job declared dead by the stale check (it took too long) must not publish.
  if (await revisionEnded(deps.storage, job.id)) return { dead: true };
  const fresh = await deps.storage.getGame(rev.gameId);
  // Only onto what it was built from. The draft key also catches a change to an old private
  // draft, whose version stays 0; publishVersion's expectedVersion closes the window after this read.
  if (!fresh || moved(fresh, base)) return { superseded: true };
  const reference = out.reference ? revisedCard(out.reference, await deps.storage.getReference(rev.gameId).catch(() => null)) : undefined;
  const version = await publishRevision(deps, {
    gameId: rev.gameId, bundle: out.bundle, baseVersion: base.version,
    // The card describes the revised game; without one publishVersion keeps the old card.
    ...(reference ? { reference } : {}),
    ...(fresh.mature ? { mature: { themes: fresh.themes ?? [] } } : {}),
  });
  if (version === null) return { superseded: true };
  // The job id goes on the entry in this same write, so a worker that dies after it is seen as published (finding 5).
  await appendEntry(deps, rev.gameId, job.id, () => ({
    n: rev.n, at: Date.now(), prompt: job.prompt, version, changes: capChanges(out.changes), ...(out.areas.length ? { areas: out.areas } : {}),
  }));
  return { version };
}

interface Result {
  outcome: RevisionOutcome;
  error?: string;
  extra?: Partial<JobRevision>;
  changes?: string[];
  failure?: JobFailure;
  superseded?: boolean;
  /** Whether the edit is given back; absent: `refundable(outcome)`. */
  refund?: boolean;
}

/**
 * The card of a revised game (code review 2, item 5): everything the game is made of, what it uses
 * and the names it takes come from the revised bundle, so replaced things stop being described and
 * new names are the ones later games avoid. What the game is about (the axes and keywords, with the
 * concept line and its embedding made from them) came from the creator's original request, which a
 * revision does not have: those are kept from the card the game had, with the label that says where
 * they came from.
 */
export function revisedCard(fresh: ReferenceCard, old: ReferenceCard | null): ReferenceCard {
  if (!old) return fresh;
  // `subject` says where the keywords came from, so it travels with them: the old card's label, or none
  // when the old card has none (it is then labelled by the library's upkeep, references.ts). Never the
  // fresh card's, which is "text" because a revision has no request.
  const { embedding: _dropped, subject: _fresh, ...what } = fresh.what;
  return {
    ...fresh,
    mature: fresh.mature || old.mature,
    what: {
      ...what, axes: old.what.axes, keywords: old.what.keywords, concept: old.what.concept,
      ...(old.what.subject ? { subject: old.what.subject } : {}),
      ...(old.what.embedding ? { embedding: old.what.embedding } : {}),
    },
  };
}

export async function runRevisionJob(job: StoredJob, deps: ServerDeps): Promise<void> {
  const { storage, pipeline } = deps;
  const rev = job.revision!;
  const host = new JobHost(deps, job, rev.gameId);
  host.onlyWhileRunning = true;
  // Revisions take no screenshots: there is no client waiting on a draft to render.
  host.requestShots = async () => null;
  const started = Date.now();
  const runningStage = (): StageId =>
    (host.job.stages.find((s) => s.status === "running") ?? [...host.job.stages].reverse().find((s) => s.status === "done"))?.id ?? "intake";

  let result: Result;
  let record: BuildRecord | undefined;
  let thrown: BuildRecord | undefined;
  try {
    // A job ended before it ran (a launch reported failed that ran anyway, a stale check) does nothing,
    // and so does a job the route has not finished writing (reserved: its edit is not taken yet).
    if (await revisionEnded(storage, job.id)) return;
    if (job.revisionReserved) {
      console.error(`[gen/server] revision job ${job.id} is still reserved by the route; not running it`);
      return;
    }
    const game = await storage.getGame(rev.gameId);
    const bytes = game ? await storage.getFile(game.draftKey) : null;
    if (!game || !bytes) throw new Error(`game ${rev.gameId} or its bundle is missing`);
    // The version this revision is built from: it may publish only onto this one.
    const base: Base = { version: game.version, draftKey: game.draftKey };
    const bundle = JSON.parse(new TextDecoder().decode(bytes)) as GameBundle;
    if (!pipeline.runRevision) throw new Error("this pipeline cannot revise games");
    const out = await pipeline.runRevision(
      {
        jobId: job.id, gameId: rev.gameId, prompt: job.prompt, bundle, n: rev.n,
        ...(game.mature ? { mature: true } : {}),
        ...(game.revisions?.history.length ? { earlier: game.revisions.history.map((h) => h.prompt) } : {}),
      },
      host,
    );
    await host.setPipelineCost(out.cost);
    record = out.record;

    if (out.outcome === "published" && out.bundle) {
      await host.update((j) => {
        const s = j.stages.find((x) => x.id === "publish");
        if (s) s.status = "running";
      });
      const r = await apply(deps, job, base, out as RevisionOutput & { bundle: GameBundle });
      if ("dead" in r) return; // already ended by the stale check, which settled everything
      if ("superseded" in r) result = { outcome: "failed", error: REVISION_SUPERSEDED, superseded: true };
      else {
        const changes = capChanges(out.changes);
        result = { outcome: "published", extra: { changes, version: r.version }, changes };
      }
    } else {
      const outcome = out.outcome === "published" ? "failed" : out.outcome;
      const error = out.reason || REVISION_REASONS[outcome];
      // Code review 5, finding 1: a refusal or an unsupported request that came after paid work uses the edit.
      const refund = refundable(outcome, { worked: revisionWorked(out), preexisting: revisionPreexisting(out), uncounted: out.uncounted === true });
      result = { outcome, error, refund, extra: out.suggestions?.length ? { suggestions: out.suggestions } : {} };
      if (!refund && !(await revisionEnded(storage, job.id))) {
        // The work was done, so the edit stays used; the history lists it at the game's unchanged version.
        await appendEntry(deps, rev.gameId, job.id, (g) => ({
          n: rev.n, at: Date.now(), prompt: job.prompt, version: g.version, changes: capChanges(out.changes),
          ...(out.areas.length ? { areas: out.areas } : {}), outcome, reason: error.slice(0, REVISION_LIMITS.changeChars),
        }));
      }
    }
    console.log(`[gen/server] revision job ${job.id} (game ${rev.gameId} #${rev.n}) ${result.outcome} in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}`);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id} failed after ${Date.now() - started} ms`, err);
    // Set only when the job threw: an engine or provider fault, as opposed to an ending the pipeline chose.
    result = { outcome: "failed", error: REVISION_FAILED, failure: classifyFailure(err, runningStage(), started) };
    thrown = failureDetail(err);
  }

  const { outcome, error, changes, failure, superseded, refund } = result;
  // How the revision went, for operators, as build jobs have (jobs/record.ts): never public, never fails the job.
  await saveBuildRecord(storage, {
    v: 1, jobId: job.id, gameId: rev.gameId, outcome: outcome === "published" ? "done" : "failed", at: new Date().toISOString(),
    seconds: Math.round((Date.now() - started) / 1000), cost: host.totalCost,
    revision: { n: rev.n, outcome, counted: !(refund ?? refundable(outcome)), ...(superseded ? { superseded: true } : {}) },
    ...(failure ? { failure } : {}),
    ...(changes?.length ? { changes } : {}),
    ...(record ?? thrown ? { pipeline: record ?? thrown } : {}),
  });
  const extra = superseded ? { ...result.extra, superseded: true as const } : result.extra;
  try {
    await endRevisionJob(deps, host.job, {
      status: outcome === "published" ? "done" : "failed",
      outcome,
      ...(error ? { error } : {}),
      ...(extra ? { extra } : {}),
      ...(changes ? { changes } : {}),
      ...(failure ? { failure } : {}),
      refund: refund ?? refundable(outcome),
      cost: host.totalCost,
    });
  } catch (err) {
    // The end claim could not be taken (storage down): the stale check ends the job later.
    console.error(`[gen/server] revision job ${job.id}: could not end it`, err);
  }
}

/**
 * Gives a lock back and clears the game's `revisingJobId`, for the route when it fails
 * before a job exists. Never throws. A job that exists is ended with `endRevisionJob`.
 */
export async function releaseRevision(deps: ServerDeps, gameId: string, lock: number): Promise<void> {
  try {
    await releaseRevisionLock(deps.storage, gameId, lock);
  } catch (err) {
    console.error(`[gen/server] game ${gameId}: could not release the revision lock`, err);
  }
}
