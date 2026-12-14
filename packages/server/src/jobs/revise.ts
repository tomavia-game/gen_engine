/**
 * The revision job (docs/feedback/streams/e-revise.md, "The worker"): runs
 * `pipeline.runRevision` on a finished game and, when the changed game was proved,
 * publishes it as the game's next version through stream F's `publishVersion`.
 *
 * Only "published" uses one of the game's revisions. Every other outcome, and any throw,
 * leaves the game record and its files exactly as they were; the job ends "failed" with a
 * plain reason and `revision.outcome`. The lock is always given back and `revisingJobId`
 * cleared. Never throws, like runJob: an async Lambda invoke must not be retried into a
 * second paid run.
 */
import { classifyFailure } from "./failure";
import type { JobFailure } from "@gen/spec";
import { REVISION_LIMITS, type GameBundle, type JobRevision, type RevisionEntry, type RevisionOutcome, type RevisionOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import { PublishError, publishVersion } from "../publish";
import { releaseRevisionLock } from "../revise/lock";
import type { StoredGame, StoredJob } from "../storage/types";
import { JobHost, writeDraft } from "./host";

export const REVISION_FAILED = "Something went wrong while changing your game. Your game is unchanged. Please try again.";
export const REVISION_SUPERSEDED = "Your game was changed by another edit while this one ran, so this one was not used. Your game is unchanged.";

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
    if (await deps.storage.putGameIf(next, cur)) return next;
  }
  throw new Error(`game ${gameId}: record kept changing during a revision write`);
}

const capChanges = (lines: string[]) => lines.slice(0, REVISION_LIMITS.changeLines).map((l) => l.slice(0, REVISION_LIMITS.changeChars));

function withRevision(g: StoredGame, jobId: string, entry: RevisionEntry): StoredGame {
  const next: StoredGame = { ...g, revisions: { used: entry.n, history: [...(g.revisions?.history ?? []), entry] } };
  if (next.revisingJobId === jobId) delete next.revisingJobId;
  return next;
}

/** Publishes the proved bundle (or, for a game its creator kept private, replaces the draft). Returns the version it made, or a reason it was dropped. */
async function apply(deps: ServerDeps, job: StoredJob, out: RevisionOutput & { bundle: GameBundle }): Promise<{ version: number } | { reason: string }> {
  const { storage } = deps;
  const rev = job.revision!;
  const fresh = await storage.getGame(rev.gameId);
  // The hard limit: only the revision that follows the last published one may publish.
  if (!fresh || (fresh.revisions?.used ?? 0) !== rev.n - 1) return { reason: REVISION_SUPERSEDED };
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

  let published: number | undefined;
  for (let attempt = 0; attempt < 2 && published === undefined; attempt++) {
    try {
      const r = await publishVersion(deps, {
        gameId: rev.gameId, bundle: out.bundle, reason: "revised",
        ...(fresh.mature ? { mature: { themes: fresh.themes ?? [] } } : {}),
      });
      published = r.version;
    } catch (err) {
      if (!(err instanceof PublishError && err.code === "contended") || attempt === 1) throw err;
    }
  }
  const version = published!;
  await updateGame(deps, rev.gameId, (g) => withRevision(g, job.id, entry(version)));
  return { version };
}

export async function runRevisionJob(job: StoredJob, deps: ServerDeps): Promise<void> {
  const { storage, pipeline } = deps;
  const rev = job.revision!;
  const host = new JobHost(deps, job, rev.gameId);
  // Revisions take no screenshots: there is no client waiting on a draft to render.
  host.requestShots = async () => null;
  const started = Date.now();

  let result: { outcome: RevisionOutcome; error?: string; extra?: Partial<JobRevision>; changes?: string[] };
  // Set when the job threw: where and why (an engine or provider fault, as opposed to an ending the pipeline chose).
  let failure: JobFailure | undefined;
  try {
    const game = await storage.getGame(rev.gameId);
    const bytes = game ? await storage.getFile(game.draftKey) : null;
    if (!game || !bytes) throw new Error(`game ${rev.gameId} or its bundle is missing`);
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
      const r = await apply(deps, job, out as RevisionOutput & { bundle: GameBundle });
      if ("reason" in r) result = { outcome: "failed", error: r.reason };
      else {
        const changes = capChanges(out.changes);
        result = { outcome: "published", extra: { changes, version: r.version }, changes };
      }
    } else {
      const outcome = out.outcome === "published" ? "failed" : out.outcome;
      result = { outcome, error: out.reason || REVISION_REASONS[outcome], extra: out.suggestions?.length ? { suggestions: out.suggestions } : {} };
    }
    console.log(`[gen/server] revision job ${job.id} (game ${rev.gameId} #${rev.n}) ${result.outcome} in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}`);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id} failed after ${Date.now() - started} ms`, err);
    const running = host.job.stages.find((s) => s.status === "running") ?? [...host.job.stages].reverse().find((s) => s.status === "done");
    failure = classifyFailure(err, running?.id ?? "intake", started);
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
      if (failure) j.failure = failure;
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
