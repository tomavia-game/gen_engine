import type { ServerDeps } from "../deps";
import type { StoredGame } from "../storage/types";
import { isConfirmedMature } from "../mature";
import { JobHost, writeDraft } from "./host";

export const FAILED_MESSAGE = "Something went wrong while making your game. Please try again with the same idea or a new one.";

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
  try {
    const out = await pipeline.runPipeline(
      { jobId, gameId, prompt: job.prompt, answers: job.answers ?? {}, intake: job.intake, seed: job.seed ?? 1, ...(isConfirmedMature(job.mature) ? { mature: true } : {}) },
      host,
    );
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
      editTokenHash: job.editTokenHash,
      jobId,
      draftKey: keys.bundle,
      draftAssetsKey: keys.assets,
    };
    await storage.putGame(game);
    await host.update((j) => {
      j.status = "done";
      j.gameId = gameId;
      j.pct = 100;
      j.cost = host.totalCost;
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
