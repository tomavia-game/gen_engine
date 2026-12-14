/**
 * The revision job (docs/feedback/streams/e-revise.md, "The worker"): runs
 * `pipeline.runRevision` on a finished game and, when the changed game was proved,
 * publishes it as the game's next version through stream F's `publishVersion`.
 *
 * Counting (design-review-1 ruling 17): the job takes one of the game's edits when it ends
 * "published", "unproven" or "unchanged" (`revisionCounts`), written here with the same
 * conditional care as the publish: only while `revisions.used` is still `n - 1`. "failed"
 * (any throw, a lost race, a worker that dies) is refunded, and "unsupported" and "refused"
 * were turned away before any work, so those count nothing. Only "published" changes the
 * game's version or files. The lock is always given back and `revisingJobId` cleared. Never
 * throws, like runJob: an async Lambda invoke must not be retried into a second paid run.
 */
import { REVISION_LIMITS, revisionCounts, type GameBundle, type JobRevision, type MatureTheme, type RevisionEntry, type RevisionOutcome, type RevisionOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import { PublishError, publishVersion } from "../publish";
import { releaseRevisionLock } from "../revise/lock";
import type { StoredGame, StoredJob } from "../storage/types";
import { JobHost, writeDraft } from "./host";

export const REVISION_FAILED = "Something went wrong while changing your game. Your game is unchanged. Please try again.";
export const REVISION_SUPERSEDED = "Your game was changed somewhere else while this edit ran, so this edit was dropped and did not use one of your edits. Your game is unchanged.";

/** What the creator reads when the pipeline gives no reason of its own. */
export const REVISION_REASONS: Record<Exclude<RevisionOutcome, "published">, string> = {
  refused: "We can't make that change to a game. Your game is unchanged.",
  unsupported: "The engine can't make that change yet. Your game is unchanged.",
  unchanged: "That request didn't change anything in the game, so your game is unchanged. Try saying exactly what should be different.",
  unproven: "We couldn't make that change and keep the game playable. Your game is unchanged.",
  failed: REVISION_FAILED,
};

/** Attempts at a conditional record write before giving up (each loss means another publish just won). */
const WRITE_ATTEMPTS = 8;

/**
 * Read-modify-write of a game record, conditional on its version so a publish that lands
 * in between is never overwritten. `mutate` returns null to leave the record alone.
 */
async function updateGame(deps: ServerDeps, gameId: string, mutate: (g: StoredGame) => StoredGame | null): Promise<StoredGame | null> {
  for (let i = 0; i < WRITE_ATTEMPTS; i++) {
    const cur = await deps.storage.getGame(gameId);
    if (!cur) return null;
    const next = mutate(structuredClone(cur));
    if (!next) return cur;
    if (await deps.storage.putGameIf(next, cur.version)) return next;
  }
  throw new Error(`game ${gameId}: record kept changing during a revision write`);
}

const capChanges = (lines: string[]) => lines.slice(0, REVISION_LIMITS.changeLines).map((l) => l.slice(0, REVISION_LIMITS.changeChars));

function withRevision(g: StoredGame, jobId: string, entry: RevisionEntry): StoredGame {
  const next: StoredGame = { ...g, revisions: { used: entry.n, history: [...(g.revisions?.history ?? []), entry] } };
  if (next.revisingJobId === jobId) delete next.revisingJobId;
  return next;
}

/** What the worker read when the revision started: the game's version and the bundle file it was built from. */
interface Base {
  version: number;
  draftKey: string;
}

/** The game moved on since the revision started (another publish, a controls save, a counted edit). */
const moved = (g: StoredGame, base: Base, n: number) => (g.revisions?.used ?? 0) !== n - 1 || g.version !== base.version || g.draftKey !== base.draftKey;

/**
 * The one call that publishes a revision. `baseVersion` is the version the revision was
 * built from. Stream F is adding `baseVersion` to `publishVersion` (design-review-1 ruling 5),
 * which fails with a stale error when the game has moved on; until it lands, `apply` checks
 * the version just before this call. When it lands, pass `baseVersion` below and map F's
 * stale error to `null` (dropped, outcome "failed", not counted).
 */
async function publishRevision(deps: ServerDeps, input: { gameId: string; bundle: GameBundle; baseVersion: number; mature?: { themes: MatureTheme[] } }): Promise<number | null> {
  const { gameId, bundle, mature } = input;
  for (let attempt = 0; ; attempt++) {
    try {
      return (await publishVersion(deps, { gameId, bundle, reason: "revised", ...(mature ? { mature } : {}) })).version;
    } catch (err) {
      if (!(err instanceof PublishError && err.code === "contended") || attempt === 1) throw err;
    }
  }
}

/** Publishes the proved bundle (or, for a game its creator kept private, replaces the draft). Returns the version it made, or a reason it was dropped. */
async function apply(deps: ServerDeps, job: StoredJob, base: Base, out: RevisionOutput & { bundle: GameBundle }): Promise<{ version: number } | { reason: string }> {
  const { storage } = deps;
  const rev = job.revision!;
  const fresh = await storage.getGame(rev.gameId);
  // The hard limit: only the edit that follows the last counted one may publish, and only onto the version it was built from.
  if (!fresh || moved(fresh, base, rev.n)) return { reason: REVISION_SUPERSEDED };
  const entry = (version: number): RevisionEntry => ({
    n: rev.n, at: Date.now(), prompt: job.prompt, version, changes: capChanges(out.changes), ...(out.areas.length ? { areas: out.areas } : {}),
  });

  if (!fresh.published) {
    // A draft made before automatic publishing: revising must not publish what its creator kept private.
    const keys = await writeDraft(deps, rev.gameId, out.bundle);
    const meta = out.bundle.spec.meta;
    await updateGame(deps, rev.gameId, (g) => {
      const next: StoredGame = {
        ...g, title: meta.title, tagline: meta.tagline, synopsis: meta.synopsis, view: meta.view, render: meta.render,
        specUrl: storage.publicUrl(keys.bundle), assetsUrl: storage.publicUrl(keys.assets), draftKey: keys.bundle, draftAssetsKey: keys.assets,
        updatedAt: Date.now(),
      };
      if (out.bundle.spec.open) next.open = true;
      else delete next.open;
      return withRevision(next, job.id, entry(g.version));
    });
    return { version: fresh.version };
  }

  const version = await publishRevision(deps, {
    gameId: rev.gameId, bundle: out.bundle, baseVersion: base.version,
    ...(fresh.mature ? { mature: { themes: fresh.themes ?? [] } } : {}),
  });
  if (version === null) return { reason: REVISION_SUPERSEDED };
  await updateGame(deps, rev.gameId, (g) => withRevision(g, job.id, entry(version)));
  return { version };
}

/**
 * Takes one of the game's edits for an attempt that did the work but published nothing
 * ("unproven", "unchanged"): a history entry at the game's current version. Conditional
 * like the publish: false when the game's count moved meanwhile (then nothing is written).
 */
async function countUnpublished(deps: ServerDeps, job: StoredJob, outcome: RevisionOutcome, out: RevisionOutput, reason: string): Promise<boolean> {
  const rev = job.revision!;
  let counted = false;
  await updateGame(deps, rev.gameId, (g) => {
    if ((g.revisions?.used ?? 0) !== rev.n - 1) return null;
    counted = true;
    return withRevision(g, job.id, {
      n: rev.n, at: Date.now(), prompt: job.prompt, version: g.version, changes: capChanges(out.changes),
      ...(out.areas.length ? { areas: out.areas } : {}), outcome, reason: reason.slice(0, REVISION_LIMITS.changeChars),
    });
  });
  return counted;
}

export async function runRevisionJob(job: StoredJob, deps: ServerDeps): Promise<void> {
  const { storage, pipeline } = deps;
  const rev = job.revision!;
  const host = new JobHost(deps, job, rev.gameId);
  // Revisions take no screenshots: there is no client waiting on a draft to render.
  host.requestShots = async () => null;
  const started = Date.now();

  let result: { outcome: RevisionOutcome; error?: string; extra?: Partial<JobRevision>; changes?: string[] };
  try {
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

    if (out.outcome === "published" && out.bundle) {
      await host.update((j) => {
        const s = j.stages.find((x) => x.id === "publish");
        if (s) s.status = "running";
      });
      const r = await apply(deps, job, base, out as RevisionOutput & { bundle: GameBundle });
      if ("reason" in r) result = { outcome: "failed", error: r.reason };
      else {
        const changes = capChanges(out.changes);
        result = { outcome: "published", extra: { changes, version: r.version }, changes };
      }
    } else {
      const outcome = out.outcome === "published" ? "failed" : out.outcome;
      const error = out.reason || REVISION_REASONS[outcome];
      const extra = out.suggestions?.length ? { suggestions: out.suggestions } : {};
      // A counted outcome whose count could not be taken (the game's count moved) is dropped like a lost publish: refunded.
      if (revisionCounts(outcome) && !(await countUnpublished(deps, job, outcome, out, error))) result = { outcome: "failed", error: REVISION_SUPERSEDED };
      else result = { outcome, error, extra };
    }
    console.log(`[gen/server] revision job ${job.id} (game ${rev.gameId} #${rev.n}) ${result.outcome} in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}`);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id} failed after ${Date.now() - started} ms`, err);
    result = { outcome: "failed", error: REVISION_FAILED };
  }

  // The lock goes back before the job reads as ended, so a creator who sees "done" can ask again at once.
  await endRevision(deps, host.job);
  try {
    await host.update((j) => {
      const { outcome, error, extra, changes } = result;
      j.status = outcome === "published" ? "done" : "failed";
      if (outcome === "published") j.pct = 100;
      if (error) j.error = error;
      j.revision = { ...j.revision!, outcome, ...extra };
      if (changes?.length) j.changes = changes;
      j.cost = host.totalCost;
      delete j.revisionLock;
      const failedRun = outcome === "failed" || outcome === "unproven";
      for (const s of j.stages) {
        if (s.status === "pending") s.status = "skipped";
        if (s.status === "running") s.status = failedRun ? "failed" : "done";
      }
    });
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not record its end`, err);
  }
}

/**
 * Gives the lock back and clears the game's `revisingJobId` when it still names this job.
 * Never throws. Shared with the route, whose launch can fail before any worker runs.
 */
export async function endRevision(deps: ServerDeps, job: StoredJob): Promise<void> {
  const rev = job.revision;
  if (!rev) return;
  try {
    if (job.revisionLock !== undefined) await releaseRevisionLock(deps.storage, rev.gameId, job.revisionLock);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not release its lock`, err);
  }
  try {
    await updateGame(deps, rev.gameId, (g) => {
      if (g.revisingJobId !== job.id) return null;
      delete g.revisingJobId;
      return g;
    });
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id}: could not clear the game's running revision`, err);
  }
}
