/**
 * runPipeline: brief -> skeleton -> parallel fill (+ assets in the background)
 * -> compile -> verify/repair -> asset resolution -> visual check -> bundle.
 *
 * Overall deadline about 170 s. When behind, optional work is skipped (second
 * repair round, custom sprites, visual check) instead of overrunning; the fill
 * stages and repairs degrade to code defaults on failure. Only the brief and
 * skeleton are required.
 */
import { parseSpec, type GameBundle, type PipelineHost, type PipelineInput, type PipelineOutput, type Reveal } from "@gen/spec";
import { applyAnswers, isIntakeState, type IntakeState } from "./authoring/axes";
import type { BriefOut, SkeletonOut } from "./authoring/schemas";
import { AssetJob } from "./assets/resolve";
import { compile } from "./compile/compile";
import { decompile } from "./compile/decompile";
import { CostMeter } from "./providers/cost";
import { createModels } from "./providers/router";
import type { Models } from "./providers/types";
import { idPlan, stageBrief, stageBriefExtras, stageSkeleton } from "./stages/design";
import { openFamilyOf, openWorldsEnabled, regionalFallback, stageBriefOpen, stageOpenParts } from "./stages/open";
import { stageNarrative, stageRules, stageTables, startEarlyFill } from "./stages/fill";
import { intake } from "./stages/intake";
import { build, verifyAndRepair, type RepairResult } from "./stages/repair";
import { runVerify } from "./adapters/verify";
import { visualCheck, type VisualResult } from "./stages/visual";
import { textPass, type TextPassResult } from "./text/pass";
import type { Run, Sections } from "./stages/context";
import { Deadline, realClock, type Clock } from "./util/clock";
import { RefusalError } from "./util/retry";
import { clip } from "./util/text";
import { PipelineError } from "./errors";
import { markMature, policyFor, withContentPolicy } from "./prompts/mature";
import { contentReview } from "./stages/review";

export const DEFAULT_DEADLINE_MS = 170_000;

export interface RunDeps {
  models?: Models;
  clock?: Clock;
  meter?: CostMeter;
  log?: (line: string) => void;
  deadlineMs?: number;
  /**
   * "static": stop after the text pass with one compile and static verification (no repair
   * ladder, playtests, art or visual check). For looking at authored output of games the
   * engine cannot play yet, such as open worlds before their systems land (scripts/gen.ts --static).
   */
  stopAfter?: "static";
}

export interface PipelineDebug {
  timings: Record<string, number>;
  notes: string[];
  sections: Sections;
  routing: ReturnType<Models["routing"]>;
  breakdown: ReturnType<CostMeter["breakdown"]>;
  repair: Pick<RepairResult, "rounds" | "degraded" | "compileRepairs" | "ladder">;
  visual: VisualResult;
  text: Omit<TextPassResult, "sections">;
  worldSlots: string;
  totalMs: number;
}

export { PipelineError };

export async function runPipelineDetailed(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<{ output: PipelineOutput; debug: PipelineDebug }> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const deadline = new Deadline(clock, deps.deadlineMs ?? (Number(host.env.PIPELINE_DEADLINE_MS) || DEFAULT_DEADLINE_MS));
  const log = deps.log ?? (() => {});
  const baseModels = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(25_000), log });

  let state: IntakeState;
  if (isIntakeState(input.intake)) state = input.intake;
  else {
    // Intake cost is the host's to account for (the server adds it separately), so it gets its own meter.
    const i = await intake(input.prompt, host, { clock });
    if (!i.ok) throw new PipelineError(i.refusal ?? "This idea can't be made into a game.");
    state = i.state as IntakeState;
  }
  const applied = applyAnswers(state, input.answers ?? {}, input.notes);
  const preferences = applied.preferences;
  let axes = applied.axes;
  // Open worlds (docs/OPENWORLD.md): a family from the axes, top view, unless open worlds are not switched on yet.
  let family = openFamilyOf(axes);
  const openNotes: string[] = [];
  if (family && !openWorldsEnabled(host.env)) {
    openNotes.push(`open world (${family}) requested but open worlds are not enabled in this engine build; made a regional top-view adventure`);
    axes = regionalFallback(axes);
    family = "";
  }
  if (family) axes = { ...axes, view: "top" };
  // Mature content (M1, prompts/mature.ts): the one hook that adds the confirmed-18+ or tone-down block to every writing stage.
  const policy = policyFor(input, state);
  const models = withContentPolicy(baseModels, policy);

  let lastPct = 0;
  const run: Run = {
    host, models, meter, clock, deadline, log, axes, preferences,
    textMode: host.env.PIPELINE_TEXT_PASS === "measure" ? "measure" : "fix",
    prompt: input.prompt, gameId: input.gameId, seed: input.seed,
    timings: {}, notes: [...openNotes],
    ...(family ? { open: family } : {}),
    async progress(stage, status, pct, extra = {}) {
      // Background work (title card, sprites) reports out of band; overall progress never goes backwards.
      pct = lastPct = Math.max(lastPct, Math.min(100, pct));
      try {
        await host.progress({ stage, status, pct, ...(extra.note ? { note: extra.note } : {}), ...(extra.reveal ? { reveal: extra.reveal } : {}), cost: meter.total() });
      } catch (err) {
        log(`[progress] host.progress threw: ${String((err as Error).message).slice(0, 120)}`);
      }
    },
  };

  /* -------------------------------------------------------------- brief */
  await run.progress("brief", "running", 8, { note: "Designing the game" });
  // A brief the top model does not finish in time is written by the mid model rather than failing the job.
  const brief = await required(run, "brief", () => stageBrief(run), () => stageBrief(run, "mid"));
  const reveal: Partial<Reveal> = {
    title: clip(brief.title, 60),
    tagline: clip(brief.tagline, 120),
    cast: [brief.player?.name, ...(brief.cast ?? []).map((c) => c.name)].filter(Boolean).slice(0, 6) as string[],
    regions: (brief.regions ?? []).map((r) => r.name).slice(0, 8),
    notes: [brief.twist, brief.fantasy].filter(Boolean).map((n) => clip(n, 90)),
  };
  await run.progress("brief", "done", 20, { reveal });
  // Checklist, loading-screen notes and the title-card scene arrive while the skeleton is written.
  const extras = stageBriefExtras(run, brief).then(async (x) => {
    Object.assign(brief, x);
    if (x.designNotes.length) await run.progress("skeleton", "running", 23, { reveal: { notes: x.designNotes.map((n) => clip(n, 90)).slice(0, 4) } });
  });

  const assets = new AssetJob(run);
  void assets.loadLibrary();
  assets.startTitleCard(brief);

  /* ------------------------------------- skeleton (+ early fill alongside) */
  await run.progress("skeleton", "running", 22, { note: "Building the world" });
  const early = startEarlyFill(run, brief, idPlan(brief));
  // Open worlds: the world's settings (top model), then sandbox, crafting and missions (mid), alongside the skeleton.
  const openWork = run.open ? stageBriefOpen(run, brief).then((bo) => stageOpenParts(run, brief, bo)) : Promise.resolve(undefined);
  const rawSkeleton = await required(run, "skeleton", () => stageSkeleton(run, brief));
  const rawOpen = await openWork;
  // Canonicalise: compile once, then decompile, so every later stage sees final ids.
  const preview = compile({ seed: run.seed, axes, brief, skeleton: rawSkeleton, open: rawOpen });
  const canonical = decompile(preview.spec);
  const skeleton: SkeletonOut = canonical.skeleton;
  await run.progress("skeleton", "done", 45, {
    reveal: { cast: [preview.spec.player.name, ...preview.spec.npcs.map((n) => n.name)].slice(0, 6), regions: preview.spec.regions.map((r) => r.name) },
  });

  /* ------------------------------------------ fill (+ assets in parallel) */
  await run.progress("assets", "running", 46, { note: "Finding art" });
  assets.startEarly(preview.spec);
  await run.progress("fill", "running", 48, { note: "Writing dialogue, encounters and text" });
  const [narrative, rules, encounters, tables] = await Promise.all([stageNarrative(run, brief, preview.spec), stageRules(run, brief, preview.spec), early.encounters, stageTables(run, brief, preview.spec)]);
  skeleton.rules = rules ?? [];
  const fill = { narrative, encounters, tables };
  await run.progress("fill", "done", 72);

  /* ----------------------------------------------------- verify / repair */
  await extras;
  /* ------------------------------------- text: checks, comprehension, repair */
  await run.progress("fill", "running", 74, { note: "Checking the game's text" });
  const text = await textPass(run, { brief, skeleton, ...fill, ...(canonical.open ? { open: canonical.open } : {}) });
  const sections: Sections = text.sections;
  if (deps.stopAfter === "static") return staticOnly(run, sections, text, models, meter, deadline, assets, policy);
  let rr: RepairResult;
  try {
    rr = await verifyAndRepair(run, sections);
  } catch (err) {
    // The authored sections go with a failure so the game can be replayed through verification (scripts/replay.ts).
    if (err instanceof PipelineError) err.detail = { ...err.detail, notes: run.notes, text: { ...text, sections: undefined }, sections };
    throw err;
  }

  /* ------------------------------------- content limits (mature games, M1) */
  const review = await contentReview(run, rr.spec, policy);
  rr.spec = markMature(review.spec, policy);
  if (review.violations.length) run.notes.push(`content review: ${review.rewritten.length} lines rewritten, ${review.stripped.length} removed for the content limits`);

  /* ------------------------------------------------------------ assets */
  const fin = await assets.finish(rr.spec);
  const thumbUrl = await assets.titleCard;
  await run.progress("assets", "done", 95, thumbUrl ? { reveal: { titleCardUrl: thumbUrl } } : {});

  /* ------------------------------------------------------ visual check */
  await run.progress("publish", "running", 96, { note: "Final look" });
  const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: rr.report.balance ?? {} };
  const visual = await visualCheck(run, bundle);
  if (visual.applied.length) bundle.spec = parseSpec(bundle.spec);
  if (visual.skipped) run.notes.push(`visual check skipped: ${visual.skipped}`);
  for (const n of run.notes) rr.report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: n });
  const cost = meter.total();
  await run.progress("publish", "done", 100, { note: "Ready" });

  const output: PipelineOutput = { bundle, report: rr.report, cost, ...(thumbUrl ? { thumbUrl } : {}) };
  return {
    output,
    debug: {
      timings: run.timings, notes: run.notes, sections: rr.sections, routing: models.routing(), breakdown: meter.breakdown(),
      repair: { rounds: rr.rounds, degraded: rr.degraded, compileRepairs: rr.compileRepairs, ladder: rr.ladder }, visual,
      text: { issuesBefore: text.issuesBefore, issuesAfter: text.issuesAfter, comprehension: text.comprehension, rewritten: text.rewritten, fallback: text.fallback, ...(text.skipped ? { skipped: text.skipped } : {}) }, worldSlots: fin.worldError ? `unavailable: ${fin.worldError}` : "worldgen",
      totalMs: deadline.elapsed(),
    },
  };
}

/** The stopAfter "static" ending: one build and static verification, the authored game as it stands. */
async function staticOnly(run: Run, sections: Sections, text: TextPassResult, models: Models, meter: CostMeter, deadline: Deadline, assets: AssetJob, policy: ReturnType<typeof policyFor>): Promise<{ output: PipelineOutput; debug: PipelineDebug }> {
  const built = build(run, sections);
  const v = await runVerify(built.spec, { staticOnly: true });
  void assets;
  for (const n of run.notes) v.report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: n });
  for (const r of built.repairs) v.report.issues.push({ code: "compile.repair", severity: "info", path: "", message: r, fixed: true });
  await run.progress("publish", "done", 100, { note: "Stopped after static checks" });
  return {
    output: { bundle: { spec: markMature(v.spec, policy), assets: { version: 1, slots: {} } as unknown as GameBundle["assets"], balance: {} }, report: v.report, cost: meter.total() },
    debug: {
      timings: run.timings, notes: run.notes, sections, routing: models.routing(), breakdown: meter.breakdown(),
      repair: { rounds: 0, degraded: [], compileRepairs: built.repairs, ladder: { path: "unplayed", fullRuns: 0, seeds: [], fixes: [], codes: [], runs: [], steps: [], cut: [], authoredRegions: built.spec.regions.length } },
      visual: { skipped: "stopped after static checks" } as VisualResult,
      text: { issuesBefore: text.issuesBefore, issuesAfter: text.issuesAfter, comprehension: text.comprehension, rewritten: text.rewritten, fallback: text.fallback },
      worldSlots: "not resolved (stopped after static checks)", totalMs: deadline.elapsed(),
    },
  };
}

/** A required stage gets one more attempt (after the provider-level retry) if time allows. */
async function required<T extends BriefOut | SkeletonOut>(run: Run, label: string, fn: () => Promise<T>, fallback?: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof RefusalError) throw new PipelineError("This idea can't be made into a game here. Try a different one?");
    run.log(`[${label}] failed: ${String((err as Error).message).slice(0, 200)}`);
    // A faster fallback needs less time left than a second attempt at the same call.
    if (!run.deadline.has(fallback ? 70_000 : label === "brief" ? 120_000 : 80_000)) {
      await run.progress(label as "brief" | "skeleton", "failed", 100, { note: "Out of time" });
      throw new PipelineError("The game designer ran out of time. Please try again.");
    }
    if (fallback) run.notes.push(`${label}: written by the fallback model after the first call failed`);
    try {
      return await (fallback ?? fn)();
    } catch (err2) {
      await run.progress(label as "brief" | "skeleton", "failed", 100);
      throw new PipelineError(`Something went wrong while designing the game. Please try again.`, false);
    }
  }
}

export async function runPipeline(input: PipelineInput, host: PipelineHost): Promise<PipelineOutput> {
  return (await runPipelineDetailed(input, host)).output;
}
