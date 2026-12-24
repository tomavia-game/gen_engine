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
import { endRevisionJob, refundable, revisionEnded } from "../revise/end";
import { releaseRevisionLock } from "../revise/lock";
import { updateGame } from "../games";
import type { StoredGame, StoredJob, StoredRevisionEntry } from "../storage/types";
import { classifyFailure } from "./failure";
import { JobHost } from "./host";

export const REVISION_FAILED = "Something went wrong while changing your game. Your game is unchanged. Please try again.";
export const REVISION_NOT_STARTED = "We could not start your edit. This did not use one of your edits. Your game is unchanged. Please try again in a minute.";
export const REVISION_SUPERSEDED = "Your game was changed somewhere else while this edit ran, so this edit was dropped and did not use one of your edits. Your game is unchanged.";

export const REVISION_REASONS: Record<Exclude<RevisionOutcome, "published">, string> = {
  refused: "We can't make that change to a game. Your game is unchanged.",
  unsupported: "The engine can't make that change yet. Your game is unchanged.",
  unchanged: "That request didn't change anything in the game, so your game is unchanged. Try saying exactly what should be different.",
  unproven: "We couldn't make that change and keep the game playable. Your game is unchanged.",
  failed: REVISION_FAILED,
};

export const capChanges = (lines: string[]) => lines.slice(0, REVISION_LIMITS.changeLinesMax).map((l) => l.slice(0, REVISION_LIMITS.changeChars));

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

export async function recordPublished(deps: Pick<ServerDeps, "storage">, job: StoredJob, made: { version: number; changes?: string[] }): Promise<void> {
  const rev = job.revision!;
  await appendEntry(deps, rev.gameId, job.id, () => ({ n: rev.n, at: Date.now(), prompt: job.prompt, version: made.version, changes: made.changes ?? [] }));
}

interface Base {
  version: number;
  draftKey: string;
}

const moved = (g: StoredGame, base: Base) => g.version !== base.version || g.draftKey !== base.draftKey;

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

async function apply(deps: ServerDeps, job: StoredJob, base: Base, out: RevisionOutput & { bundle: GameBundle }): Promise<Applied> {
  const rev = job.revision!;
  if (await revisionEnded(deps.storage, job.id)) return { dead: true };
  const fresh = await deps.storage.getGame(rev.gameId);
  if (!fresh || moved(fresh, base)) return { superseded: true };
  const reference = out.reference ? revisedCard(out.reference, await deps.storage.getReference(rev.gameId).catch(() => null)) : undefined;
  const version = await publishRevision(deps, {
    gameId: rev.gameId, bundle: out.bundle, baseVersion: base.version,
    ...(reference ? { reference } : {}),
    ...(fresh.mature ? { mature: { themes: fresh.themes ?? [] } } : {}),
  });
  if (version === null) return { superseded: true };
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
  refund?: boolean;
}

export function revisedCard(fresh: ReferenceCard, old: ReferenceCard | null): ReferenceCard {
  if (!old) return fresh;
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
  host.requestShots = async () => null;
  const started = Date.now();
  const runningStage = (): StageId =>
    (host.job.stages.find((s) => s.status === "running") ?? [...host.job.stages].reverse().find((s) => s.status === "done"))?.id ?? "intake";

  let result: Result;
  let record: BuildRecord | undefined;
  let thrown: BuildRecord | undefined;
  try {
    if (await revisionEnded(storage, job.id)) return;
    if (job.revisionReserved) {
      console.error(`[gen/server] revision job ${job.id} is still reserved by the route; not running it`);
      return;
    }
    const game = await storage.getGame(rev.gameId);
    const bytes = game ? await storage.getFile(game.draftKey) : null;
    if (!game || !bytes) throw new Error(`game ${rev.gameId} or its bundle is missing`);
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
      if ("dead" in r) return;
      if ("superseded" in r) result = { outcome: "failed", error: REVISION_SUPERSEDED, superseded: true };
      else {
        const changes = capChanges(out.changes);
        result = { outcome: "published", extra: { changes, version: r.version }, changes };
      }
    } else {
      const outcome = out.outcome === "published" ? "failed" : out.outcome;
      const error = out.reason || REVISION_REASONS[outcome];
      result = { outcome, error, refund: refundable(outcome), extra: out.suggestions?.length ? { suggestions: out.suggestions } : {} };
    }
    console.log(`[gen/server] revision job ${job.id} (game ${rev.gameId} #${rev.n}) ${result.outcome} in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}`);
  } catch (err) {
    console.error(`[gen/server] revision job ${job.id} failed after ${Date.now() - started} ms`, err);
    result = { outcome: "failed", error: REVISION_FAILED, failure: classifyFailure(err, runningStage(), started) };
    thrown = failureDetail(err);
  }

  const { outcome, error, changes, failure, superseded, refund } = result;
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
    console.error(`[gen/server] revision job ${job.id}: could not end it`, err);
  }
}

export async function releaseRevision(deps: ServerDeps, gameId: string, lock: number): Promise<void> {
  try {
    await releaseRevisionLock(deps.storage, gameId, lock);
  } catch (err) {
    console.error(`[gen/server] game ${gameId}: could not release the revision lock`, err);
  }
}
