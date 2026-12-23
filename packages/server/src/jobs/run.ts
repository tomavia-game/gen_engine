import type { Job, PipelineInput, PipelineOutput } from "@gen/spec";
import type { ServerDeps } from "../deps";
import type { StoredJob } from "../storage/types";
import { publishVersion } from "../publish";
import { isConfirmedMature } from "../mature";
import { JobHost } from "./host";
import { classifyFailure, creatorReason, failedStage, isPaceStop, UNPROVEN_MESSAGE } from "./failure";
import { failureDetail, saveBuildRecord } from "./record";
import { runRevisionJob } from "./revise";

export const FAILED_MESSAGE = "Something went wrong while making your game. Please try again with the same idea or a new one.";
export const REVISE_FAILED = "We couldn't change the plan this time. You can build it as it is, or ask for the change again.";
export const PLAN_WRITING_NOTE = "Writing the plan";
export const PLAN_REVISING_NOTE = "Revising the plan with your change";
/** Past intake (5) and short of the build's first step: what the bar shows while the plan is written. */
const PLAN_START_PCT = 8;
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
  // The progress screen shows this job while the plan is written (issue #113): the design stage runs with a plain
  // note from the start, whatever the pipeline reports later (the fake and the real one report on the same stage).
  await host.progress({ stage: "brief", status: "running", pct: PLAN_START_PCT, note: revising ? PLAN_REVISING_NOTE : PLAN_WRITING_NOTE }).catch((err) => {
    console.warn(`[gen/server] job ${job.id}: plan progress not recorded`, err);
  });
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
    // A writing model too slow for any game ends the job here with its own sentence (issue #267): the build
    // phase would only measure the pace again, a minute and a half later, and stop the same way.
    if (!job.plan && isPaceStop(err)) throw err;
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
  } finally {
    // The plan's load of the library may have started its upkeep: let it end before this invocation does.
    await host.upkeepDone();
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
/**
 * Whether the visual check ran, for the job (Job.visualCheck, issue #185: a skipped check was said nowhere the
 * creator could read). From the same note as the log line below; the reason becomes one of four fixed words.
 */
export function visualCheckOf(issues: { code: string; message: string }[]): NonNullable<Job["visualCheck"]> {
  const note = issues.find((i) => i.code === "pipeline.note" && i.message.startsWith("visual check skipped: "));
  if (!note) return { ran: true };
  const why = note.message.slice("visual check skipped: ".length);
  const skipped = /^client did not answer/.test(why) ? "late" : /^behind schedule/.test(why) ? "behind" : /^vision model failed/.test(why) ? "model" : "none";
  return { ran: false, skipped };
}

/**
 * `[visual] ran` or `[visual] skipped: <reason>`, one per finished build, from the pipeline's
 * "visual check skipped: ..." note (pipeline run.ts). The reason is the fixed part, before any detail
 * ("vision model failed: <error>" logs as "vision model failed"), so live logs can be counted.
 */
export function visualLogLine(issues: { code: string; message: string }[]): string {
  const note = issues.find((i) => i.code === "pipeline.note" && i.message.startsWith("visual check skipped: "));
  return note ? `[visual] skipped: ${note.message.slice("visual check skipped: ".length).split(":")[0]!.trim()}` : "[visual] ran";
}

/**
 * `[human] <difficulty> <profile> <verdict> ms=<n> <boss>:<verdict>@try<n> ...` or `[human] none`, one per
 * finished build: whether the difficulty's player was played, what it found per boss and what it cost, so
 * live logs can be counted. No names or text of the game beyond boss ids.
 */
export function humanLogLine(out: Pick<PipelineOutput, "report" | "bundle">): string {
  const h = out.report.human ?? out.bundle.human;
  if (!h) return "[human] none";
  const bosses = (h.bosses ?? []).map((b) => `${b.ref}:${b.verdict}@try${b.tries}`).join(" ");
  return `[human] ${h.difficulty} ${h.profile} ${h.verdict} ms=${h.ms}${bosses ? ` ${bosses}` : ""}`;
}

export async function runJob(jobId: string, deps: ServerDeps): Promise<void> {
  const { storage, pipeline } = deps;
  const job = await storage.getJob(jobId);
  if (!job) {
    console.error(`[gen/server] runJob: job ${jobId} not found`);
    return;
  }
  // A revision of a finished game (jobs/revise.ts); every other job goes on exactly as before.
  if (job.status === "running" && job.revision) {
    await runRevisionJob(job, deps);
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
    // The sheet's controls go to the plan phase and the build alike, so a plan review keeps them.
    ...(job.controls ? { controls: job.controls } : {}),
  };
  try {
    if (job.phase === "plan") {
      if (await planPhase(deps, host, input)) return;
      // No plan could be written at all: build straight away rather than fail the job.
    }
    const out = await pipeline.runPipeline({ ...input, ...(host.job.planState !== undefined ? { plan: { state: host.job.planState } } : {}) }, host);
    await host.setPipelineCost(out.cost);
    // Every finished game is published: the gallery lists it and its reference card is stored (publish.ts).
    await publishVersion(deps, {
      gameId,
      bundle: out.bundle,
      reason: "created",
      create: { jobId, editTokenHash: job.editTokenHash, ...(job.model ? { model: job.model } : {}) },
      thumbUrl: out.thumbUrl ?? host.job.reveal.titleCardUrl ?? "",
      // Content notice and gallery tag: set only for a game made with the creator's 18+ confirmation.
      ...(isConfirmedMature(job.mature) ? { mature: { themes: job.mature!.themes } } : {}),
      ...(out.reference ? { reference: out.reference } : {}),
    });
    const playtest = playtestOf(out);
    await host.update((j) => {
      j.status = "done";
      j.gameId = gameId;
      j.pct = 100;
      j.cost = host.totalCost;
      if (out.changes?.length) j.changes = out.changes;
      if (out.visuals) j.visuals = out.visuals;
      // Whether the last look at the game ran: a skipped check is on the job and on the creator's page (#185).
      j.visualCheck = visualCheckOf(out.report.issues);
      if (out.reuse?.lines.length) j.reuse = out.reuse;
      if (playtest) j.playtest = playtest;
      delete j.draftBundleUrl;
      for (const s of j.stages) {
        if (s.status === "pending") s.status = "skipped";
        if (s.status === "running") s.status = "done";
      }
    });
    // The library's upkeep ran beside the build; it is over long before a build is, and the record counts what it did.
    await host.upkeepDone();
    // How the game was made, for operators (jobs/record.ts): never public, never fails the job.
    await saveBuildRecord(storage, {
      v: 1, jobId, gameId, outcome: "done", at: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000), cost: host.totalCost,
      ...(out.changes?.length ? { changes: out.changes } : {}),
      ...(host.library ? { library: host.library } : {}),
      pipeline: out.record ?? { report: out.report },
    });
    console.log(`${visualLogLine(out.report.issues)} (job ${jobId})`);
    console.log(`${humanLogLine(out)} (job ${jobId})`);
    console.log(`[gen/server] job ${jobId} done in ${Date.now() - started} ms, $${host.totalCost.usd.toFixed(3)}, report ok=${out.report.ok}`);
  } catch (err) {
    console.error(`[gen/server] job ${jobId} failed after ${Date.now() - started} ms`, err);
    try {
      await host.update((j) => {
        // Where and why, for a study or an operator; the creator sees only the sentence below.
        const running = j.stages.find((s) => s.status === "running") ?? [...j.stages].reverse().find((s) => s.status === "failed" || s.status === "done");
        // When the engine can say in the game's own terms what could not be made playable, the creator is told that.
        const reason = creatorReason(err);
        const failure = classifyFailure(err, failedStage(err, j.stages) ?? running?.id ?? "intake", started);
        j.failure = { ...failure, ...(reason ? { told: true } : {}) };
        j.status = "failed";
        // A game that could not be proved is never reported as a crash: without the engine's own sentence the
        // creator still reads that it could not be made playable and what to try (`told` stays for the specific one).
        j.error = reason ?? (failure.kind === "unproven" ? UNPROVEN_MESSAGE : FAILED_MESSAGE);
        j.cost = host.totalCost;
        delete j.draftBundleUrl;
        for (const s of j.stages) if (s.status === "running") s.status = "failed";
      });
    } catch (writeErr) {
      console.error(`[gen/server] job ${jobId}: could not record failure`, writeErr);
    }
    // What the failed run carried (the ladder, the blocking issues, the game as written), for operators.
    const detail = failureDetail(err);
    await host.upkeepDone();
    await saveBuildRecord(storage, {
      v: 1, jobId, gameId, outcome: "failed", at: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000), cost: host.totalCost,
      ...(host.job.failure ? { failure: host.job.failure } : {}),
      ...(host.library ? { library: host.library } : {}),
      ...(detail ? { pipeline: detail } : {}),
    });
  }
}
