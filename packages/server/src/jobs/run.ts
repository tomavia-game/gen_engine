import type { Job, PipelineInput, PipelineOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import type { StoredGame, StoredJob } from "../storage/types";
import { isConfirmedMature } from "../mature";
import { JobHost, writeDraft } from "./host";

export const FAILED_MESSAGE = "Something went wrong while making your game. Please try again with the same idea or a new one.";
export const REVISE_FAILED = "We couldn't change the plan this time. You can build it as it is, or ask for the change again.";
export const CHANGE_REFUSED = "We couldn't make that change. The plan below is unchanged.";

/**
 * The plan phase (docs/FLESHOUT.md, O1): write the plan, or revise it from the newest
 * change request, and leave the job waiting in `review`. Returns false only when there is
 * no plan and none could be written, so the caller builds without one instead of failing.
 * A refused or failed revision keeps the plan shown, says why in `planNote` and does not
 * use up a round.
 */
async function planPhase(deps: ServerDeps, host: JobHost, input: PipelineInput): Promise<boolean> {
  const job = host.job;
  const changes = job.planChanges ?? [];
  const revising = !!job.plan && changes.length > 0;
  const settle = (j: StoredJob) => {
    j.status = "review";
    delete j.phase;
    j.cost = host.totalCost;
    for (const s of j.stages) if (s.status === "running") s.status = "done";
  };
  try {
    const out = await deps.pipeline.runPlan(
      { ...input, ...(job.planState !== undefined ? { plan: { state: job.planState } } : {}), ...(changes.length ? { planChanges: changes } : {}) },
      host,
    );
    await host.setPipelineCost(out.cost);
    await host.update((j) => {
      if (out.ok || !j.plan) {
        j.plan = out.plan;
        j.planState = out.state;
        j.planRound = revising && out.ok ? (j.planRound ?? 0) + 1 : (j.planRound ?? 0);
        delete j.planNote;
      }
      if (!out.ok) {
        j.planNote = out.refusal || CHANGE_REFUSED;
        j.planChanges = changes.slice(0, -1);
      }
      settle(j);
    });
    return true;
  } catch (err) {
    console.error(`[gen/server] job ${job.id}: plan failed`, err);
    if (!job.plan) {
      await host.update((j) => {
        j.phase = "build";
        const brief = j.stages.find((s) => s.id === "brief");
        if (brief) brief.note = "Building without a plan review";
      });
      return false;
    }
    await host.update((j) => {
      j.planNote = REVISE_FAILED;
      j.planChanges = changes.slice(0, -1);
      settle(j);
    });
    return true;
  }
}

/**
 * What the playtests found for the chosen difficulty, for the progress screen: the human stage's own
 * sentence (HumanReport.line), from the report or the bundle. Nothing when the stage did not run.
 */
export function playtestOf(out: Pick<PipelineOutput, "report" | "bundle">): Job["playtest"] | undefined {
  const human = out.report.human ?? out.bundle.human;
  const line = human?.line?.trim();
  return human && line ? { difficulty: human.difficulty, line } : undefined;
}

/**
 * Runs the pipeline for a job that has been started. Never throws: failures
 * are recorded on the job (player-facing message) and logged (detail), so a
 * Lambda async invoke is not retried into a second, paid run.
 */
export async function runJob(jobId: string, deps: ServerDeps): Promise<void> {
  const { storage, pipeline } = deps;
  const job = await storage.getJob(jobId);
  if (!job) {
    console.error(`[gen/server] runJob: job ${jobId} not found`);
    return;
  }
  if (job.status !== "running" || !job.gameId || !job.editTokenHash) {
    console.warn(`[gen/server] runJob: job ${jobId} is ${job.status}; not running it`);
    return;
  }
  const gameId = job.gameId;
  const host = new JobHost(deps, job, gameId);
  const started = Date.now();
  const input: PipelineInput = {
    jobId, gameId, prompt: job.prompt, answers: job.answers ?? {}, intake: job.intake, seed: job.seed ?? 1,
    ...(isConfirmedMature(job.mature) ? { mature: true } : {}),
    ...(job.notes ? { notes: job.notes } : {}),
  };
  try {
    if (job.phase === "plan") {
      if (await planPhase(deps, host, input)) return;
      // No plan could be written at all: build straight away rather than fail the job.
    }
    const out = await pipeline.runPipeline({ ...input, ...(host.job.planState !== undefined ? { plan: { state: host.job.planState } } : {}) }, host);
    await host.setPipelineCost(out.cost);
    const keys = await writeDraft(deps, gameId, out.bundle);
    const meta = out.bundle.spec.meta;
    const game: StoredGame = {
      id: gameId,
      title: meta.title,
      tagline: meta.tagline,
      synopsis: meta.synopsis,
      view: meta.view,
      render: meta.render,
      version: 0,
      specUrl: storage.publicUrl(keys.bundle),
      assetsUrl: storage.publicUrl(keys.assets),
      thumbUrl: out.thumbUrl ?? host.job.reveal.titleCardUrl ?? "",
      published: false,
      createdAt: Date.now(),
      // Content notice and gallery tag: set only for a game made with the creator's 18+ confirmation.
      ...(isConfirmedMature(job.mature) ? { mature: true, themes: meta.themes?.length ? meta.themes : job.mature!.themes } : {}),
      ...(out.bundle.spec.open ? { open: true } : {}),
      ...(meta.difficulty ? { difficulty: meta.difficulty } : {}),
      editTokenHash: job.editTokenHash,
      jobId,
      draftKey: keys.bundle,
      draftAssetsKey: keys.assets,
    };
    await storage.putGame(game);
    const playtest = playtestOf(out);
    await host.update((j) => {
      j.status = "done";
      j.gameId = gameId;
      j.pct = 100;
      j.cost = host.totalCost;
      if (out.changes?.length) j.changes = out.changes;
      if (playtest) j.playtest = playtest;
      delete j.draftBundleUrl;
      for (const s of j.stages) {
        if (s.status === "pending") s.status = "skipped";
        if (s.status === "running") s.status = "done";
      }
    });
    console.log(`[gen/server] job ${jobId} done in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}, report ok=${out.report.ok}`);
  } catch (err) {
    console.error(`[gen/server] job ${jobId} failed after ${Date.now() - started} ms`, err);
    try {
      await host.update((j) => {
        j.status = "failed";
        j.error = FAILED_MESSAGE;
        j.cost = host.totalCost;
        delete j.draftBundleUrl;
        for (const s of j.stages) if (s.status === "running") s.status = "failed";
      });
    } catch (writeErr) {
      console.error(`[gen/server] job ${jobId}: could not record failure`, writeErr);
    }
  }
}
