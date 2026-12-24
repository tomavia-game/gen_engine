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
const PLAN_START_PCT = 8;
export const CHANGE_REFUSED = "We couldn't make that change. The plan below is unchanged.";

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
    await host.upkeepDone();
  }
}

export function playtestOf(out: Pick<PipelineOutput, "report" | "bundle">): Job["playtest"] | undefined {
  const human = out.report.human ?? out.bundle.human;
  const line = human?.line?.trim();
  return human && line ? { difficulty: human.difficulty, line } : undefined;
}

export function visualCheckOf(issues: { code: string; message: string }[]): NonNullable<Job["visualCheck"]> {
  const note = issues.find((i) => i.code === "pipeline.note" && i.message.startsWith("visual check skipped: "));
  if (!note) return { ran: true };
  const why = note.message.slice("visual check skipped: ".length);
  const skipped = /^client did not answer/.test(why) ? "late" : /^behind schedule/.test(why) ? "behind" : /^vision model failed/.test(why) ? "model" : "none";
  return { ran: false, skipped };
}

export function visualLogLine(issues: { code: string; message: string }[]): string {
  const note = issues.find((i) => i.code === "pipeline.note" && i.message.startsWith("visual check skipped: "));
  return note ? `[visual] skipped: ${note.message.slice("visual check skipped: ".length).split(":")[0]!.trim()}` : "[visual] ran";
}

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
    ...(job.controls ? { controls: job.controls } : {}),
  };
  try {
    if (job.phase === "plan") {
      if (await planPhase(deps, host, input)) return;
    }
    const out = await pipeline.runPipeline({ ...input, ...(host.job.planState !== undefined ? { plan: { state: host.job.planState } } : {}) }, host);
    await host.setPipelineCost(out.cost);
    await publishVersion(deps, {
      gameId,
      bundle: out.bundle,
      reason: "created",
      create: { jobId, editTokenHash: job.editTokenHash, ...(job.model ? { model: job.model } : {}) },
      thumbUrl: out.thumbUrl ?? host.job.reveal.titleCardUrl ?? "",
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
      j.visualCheck = visualCheckOf(out.report.issues);
      if (out.reuse?.lines.length) j.reuse = out.reuse;
      if (playtest) j.playtest = playtest;
      delete j.draftBundleUrl;
      for (const s of j.stages) {
        if (s.status === "pending") s.status = "skipped";
        if (s.status === "running") s.status = "done";
      }
    });
    await host.upkeepDone();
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
        const running = j.stages.find((s) => s.status === "running") ?? [...j.stages].reverse().find((s) => s.status === "failed" || s.status === "done");
        const reason = creatorReason(err);
        const failure = classifyFailure(err, failedStage(err, j.stages) ?? running?.id ?? "intake", started);
        j.failure = { ...failure, ...(reason ? { told: true } : {}) };
        j.status = "failed";
        j.error = reason ?? (failure.kind === "unproven" ? UNPROVEN_MESSAGE : FAILED_MESSAGE);
        j.cost = host.totalCost;
        delete j.draftBundleUrl;
        for (const s of j.stages) if (s.status === "running") s.status = "failed";
      });
    } catch (writeErr) {
      console.error(`[gen/server] job ${jobId}: could not record failure`, writeErr);
    }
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
