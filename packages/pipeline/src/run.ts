/**
 * runPipeline: brief -> skeleton -> parallel fill (+ assets in the background)
 * -> compile -> verify/repair -> asset resolution -> visual check -> bundle.
 *
 * Overall deadline about 170 s for a regional game and about 360 s for an open
 * world, which also writes a story bible and its missions act by act
 * (util/budget.ts). When behind, optional work is skipped (second repair round,
 * custom sprites, visual check) instead of overrunning; the fill stages and
 * repairs degrade to code defaults on failure. Only the brief and skeleton are
 * required. With a reviewed plan (plan.ts) the brief and story come from it.
 */
import { parseSpec, type BuildRecord, type GameBundle, type GameSpec, type PipelineHost, type PipelineInput, type PipelineOutput, type Reveal, type StageId, type VerifyReport } from "@gen/spec";
import { applyAnswers, isIntakeState, type IntakeState } from "./authoring/axes";
import type { BriefOut, SkeletonOut } from "./authoring/schemas";
import { AssetJob } from "./assets/resolve";
import { compile } from "./compile/compile";
import { finishGame } from "./finish";
import { decompile } from "./compile/decompile";
import { ladderNote } from "./compile/open/tiers";
import { CostMeter } from "./providers/cost";
import { createModels, timeProfile } from "./providers/router";
import type { Models } from "./providers/types";
import { idPlan, stageBrief, stageBriefExtras, stageSkeleton } from "./stages/design";
import { openFamilyOf, openWorldsEnabled, regionalFallback, stageBriefOpen, stageOpenParts } from "./stages/open";
import { stageNarrative, stageRules, stageTables, startEarlyFill } from "./stages/fill";
import { intake } from "./stages/intake";
import { unsupportedNote } from "./stages/unsupported";
import { build, verifyAndRepair, type RepairResult } from "./stages/repair";
import { withSheetPromises } from "./stages/promises";
import { runVerify } from "./adapters/verify";
import { visualCheck, type VisualResult } from "./stages/visual";
import { textPass, type TextPassResult } from "./text/pass";
import type { Run, Sections } from "./stages/context";
import { Deadline, realClock, type Clock } from "./util/clock";
import { RefusalError } from "./util/retry";
import { clip } from "./util/text";
import { PipelineError } from "./errors";
import { loadRunLessons } from "./lessons";
import { markMature, policyFor, withContentPolicy } from "./prompts/mature";
import { contentReview } from "./stages/review";
import { stageStory, withStoryCast } from "./stages/story";
import { isPlanState, type PlanState } from "./stages/plan-state";
import { OPEN_BUDGET, REGIONAL_BUDGET, budgetOf } from "./util/budget";
import { axesRecord } from "./reference/axes";
import { referenceCheck } from "./reference/check";
import { collisionNotes, loadTakenNames } from "./reference/names";
import { packForMode, referenceMode } from "./reference/mode";

/**
 * The default deadline of an open world (about six minutes); regional games keep
 * REGIONAL_DEADLINE_MS. PIPELINE_DEADLINE_MS overrides both (util/budget.ts).
 */
export const DEFAULT_DEADLINE_MS = OPEN_BUDGET.deadlineMs;
export const REGIONAL_DEADLINE_MS = REGIONAL_BUDGET.deadlineMs;

/** The reviewed plan's state (plan.ts) when the input carries one. */
export function planStateOf(input: PipelineInput): PlanState | null {
  return isPlanState(input.plan?.state) ? input.plan!.state : null;
}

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

/** Everything a run needs before its first model call: the intake state, axes, family, budget, models and the Run. */
export interface Prepared {
  run: Run;
  state: IntakeState;
  models: Models;
  meter: CostMeter;
  deadline: Deadline;
  policy: ReturnType<typeof policyFor>;
}

/**
 * Shared by runPipeline and runPlan. The intake state comes from the reviewed plan, the
 * input, or a fresh intake call. Open worlds get the longer budget (util/budget.ts).
 */
export async function prepareRun(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<Prepared> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const log = deps.log ?? (() => {});

  const planned = planStateOf(input);
  let state: IntakeState;
  if (planned && isIntakeState(planned.intake)) state = planned.intake;
  else if (isIntakeState(input.intake)) state = input.intake;
  else {
    // Intake cost is the host's to account for (the server adds it separately), so it gets its own meter.
    const i = await intake(input.prompt, host, { clock });
    if (!i.ok) throw new PipelineError(i.refusal ?? "This idea can't be made into a game.");
    state = i.state as IntakeState;
  }
  // The creator's own note goes through the design choices (the preferences block quotes it once); what a
  // plan review added on top of it (change requests) travels in `creatorNotes` below.
  const applied = applyAnswers(state, planned?.answers ?? input.answers ?? {}, input.notes);
  let preferences = applied.preferences;
  let axes = applied.axes;
  // The prompt asked for a kind of game the engine cannot make (stages/unsupported.ts): the creator was told on
  // the sheet and picked the closest; the report says so, and the brief builds that game without promising the rest.
  const unsupportedNotes: string[] = [];
  if (state.unsupported) {
    unsupportedNotes.push(unsupportedNote(state.unsupported, axes.genre));
    preferences = [...preferences, `The prompt asks for ${state.unsupported.asked}, which this engine cannot make (there is no ${state.unsupported.missing}). Make the kind of game chosen above, and never promise the missing part in the game's text.`];
  }
  // Open worlds (docs/OPENWORLD.md): a family from the axes, top view, unless open worlds are not switched on yet.
  let family = openFamilyOf(axes);
  const openNotes: string[] = [];
  if (family && !openWorldsEnabled(host.env)) {
    openNotes.push(`open world (${family}) requested but open worlds are not enabled in this engine build; made a regional top-view adventure`);
    axes = regionalFallback(axes);
    family = "";
  }
  if (family) axes = { ...axes, view: "top" };
  const budget = budgetOf(family ? { open: family } : {});
  // A slower text model's profile stretches the budget's deadline and every call cap (providers/subq.ts); 1 and 1 otherwise.
  const pace = timeProfile(host.env);
  const deadline = new Deadline(clock, deps.deadlineMs ?? (Number(host.env.PIPELINE_DEADLINE_MS) || Math.round(budget.deadlineMs * pace.deadlineScale)), pace.callScale);
  const baseModels = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(25_000), log });
  // Mature content (M1, prompts/mature.ts): the one hook that adds the confirmed-18+ or tone-down block to every writing stage.
  const policy = policyFor(input, state);
  if (policy.mature) axes = { ...axes, mature: true };
  const models = withContentPolicy(baseModels, policy);
  const notes = (planned?.notes ?? input.notes ?? "").trim();
  // Play data is read once, before the first model call, so designContext can stay synchronous.
  const lessons = await loadRunLessons(host);

  let lastPct = 0;
  const run: Run = {
    host, models, meter, clock, deadline, log, axes, preferences,
    textMode: host.env.PIPELINE_TEXT_PASS === "measure" ? "measure" : "fix",
    prompt: input.prompt, gameId: input.gameId, seed: input.seed,
    timings: {}, notes: [...unsupportedNotes, ...openNotes],
    ...(family ? { open: family } : {}),
    ...(notes ? { creatorNotes: notes } : {}),
    ...(lessons.length ? { lessons } : {}),
    stageStatus: new Map(),
    async progress(stage, status, pct, extra = {}) {
      run.stageStatus?.set(stage, status);
      // Background work (title card, sprites) reports out of band; overall progress never goes backwards.
      pct = lastPct = Math.max(lastPct, Math.min(100, pct));
      try {
        await host.progress({ stage, status, pct, ...(extra.note ? { note: extra.note } : {}), ...(extra.reveal ? { reveal: extra.reveal } : {}), cost: meter.total() });
      } catch (err) {
        log(`[progress] host.progress threw: ${String((err as Error).message).slice(0, 120)}`);
      }
    },
  };
  // Names close published games already took (reference/names.ts, ruling 21): known before any brief is written.
  // A name the creator wrote (prompt, note, a sheet question answered in free text, plan changes asked now or folded into the
  // reviewed plan) is theirs, never one to avoid (code review 2, item 4). Other sheet answers are option ids.
  const answers = planned?.answers ?? input.answers ?? {};
  const textAnswers = state.questions.filter((q) => q.kind === "text").map((q) => answers[q.id]);
  const creator = [input.prompt, input.notes, planned?.notes, ...textAnswers, ...(planned?.changes ?? []), ...(input.planChanges ?? [])];
  const taken = await loadTakenNames({ host, axes: axesRecord(axes), ...(family ? { open: family } : {}), prompt: input.prompt, creator, mature: !!policy.mature, log });
  if (taken.length) run.takenNames = taken;
  return { run, state, models, meter, deadline, policy };
}

export async function runPipelineDetailed(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<{ output: PipelineOutput; debug: PipelineDebug }> {
  const { run, models, meter, deadline, policy } = await prepareRun(input, host, deps);
  const planned = planStateOf(input);
  const axes = run.axes;

  /* ------------------------------------------- the reference check (docs/REFERENCES.md) */
  // Alongside the brief: the closest published games, or null when none is close enough (then nothing below
  // changes by a byte). A host without a reference library makes no call at all.
  const hasLibrary = !!host.loadReferences || !!host.saveReference;
  // PIPELINE_REFERENCES (reference/mode.ts): "off" makes no check, "art" (the default) hides the set-ups from the stages.
  const refMode = referenceMode(host.env);
  const referencesReady = refMode === "off" ? Promise.resolve(null) : referenceCheck({ host, axes: axesRecord(axes), ...(run.open ? { open: run.open } : {}), prompt: input.prompt, mature: !!policy.mature, log: run.log }).catch((err) => {
    run.log(`[references] check failed: ${String((err as Error).message).slice(0, 160)}`);
    return null;
  });

  /* -------------------------------------------------------------- brief */
  await run.progress("brief", "running", 8, { note: planned ? "Building the plan you approved" : "Designing the game" });
  // A brief the top model does not finish in time is written by the mid model rather than failing the job.
  // A reviewed plan already has its brief and story bible: the build starts from them.
  const brief: BriefOut = planned ? structuredClone(planned.brief) : await required(run, "brief", () => stageBrief(run), () => stageBrief(run, "mid"));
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

  run.references = packForMode(await referencesReady, refMode);
  if (run.references) run.notes.push(`references: ${run.references.sources.map((r) => `${r.gameId} ${r.score.toFixed(2)}`).join(", ")}`);

  const assets = new AssetJob(run);
  void assets.loadLibrary();
  assets.startTitleCard(brief);

  /* ------------------------------------- skeleton (+ early fill alongside) */
  await run.progress("skeleton", "running", 22, { note: run.open ? "Writing the story" : "Building the world" });
  const early = startEarlyFill(run, brief, idPlan(brief));
  // Open worlds: the world's settings (top model) start now; the story bible (top model) runs alongside them and
  // its cast joins the brief's before the skeleton is written, so every named character becomes a person in the world.
  const settings = run.open ? stageBriefOpen(run, brief) : null;
  if (run.open) {
    run.story = planned ? planned.story : await stageStory(run, brief);
    brief.cast = withStoryCast(brief, run.story).cast;
    if (run.story) await run.progress("skeleton", "running", 26, { note: "Building the world", reveal: { cast: [brief.player?.name, ...(brief.cast ?? []).map((c) => c.name)].filter(Boolean).slice(0, 8) as string[], notes: (run.story.acts ?? []).map((a) => clip(`${a.title}: ${a.intro}`, 90)).slice(0, 3) } });
  }
  // Then sandbox, crafting and the missions of each act (mid), alongside the skeleton.
  const openWork = settings ? settings.then((bo) => stageOpenParts(run, brief, bo, run.story ?? null)) : Promise.resolve(undefined);
  const rawSkeleton = await required(run, "skeleton", () => stageSkeleton(run, brief));
  const rawOpen = await openWork;
  // Canonicalise: compile once, then decompile, so every later stage sees final ids.
  const preview = compile({ seed: run.seed, axes, brief, skeleton: rawSkeleton, open: rawOpen });
  const canonical = decompile(preview.spec);
  // Survival: the tool ladder, proven on the skeleton and crafting before dialogue, text and art are paid for
  // (issue #45). A note only, for now: compile has already lined the rungs up (compile/open/tiers.ts).
  if (preview.spec.open && preview.spec.blocks?.length) run.notes.push(ladderNote(preview.spec));
  // The bible keeps what the spec does not (premise, relations, choices): later stages and repairs read it as written.
  if (canonical.open && rawOpen?.story) canonical.open.story = rawOpen.story;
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
  // The sheet's "no fighting" is a promise the repair keeps (stages/promises.ts), whether or not the brief wrote it down.
  const sections: Sections = withSheetPromises(text.sections, axes);
  // The text check is the last part of the fill: close it before verification starts, so the progress
  // screen's first running stage is the one actually working (issue #112).
  await run.progress("fill", "done", 76);
  if (deps.stopAfter === "static") return staticOnly(run, sections, text, models, meter, deadline, assets, policy);
  let rr: RepairResult;
  try {
    rr = await verifyAndRepair(run, sections);
  } catch (err) {
    // The authored sections go with a failure so the game can be replayed through verification (scripts/replay.ts).
    if (err instanceof PipelineError) err.detail = { ...err.detail, notes: run.notes, text: { ...text, sections: undefined }, sections };
    throw err;
  }
  // Playtests and repairs are over: verify (and repair, when it ran) are done before art and packaging.
  await closeRunning(run, ["verify", "repair"], 94);

  /* ------------------------------------- content limits (mature games, M1) */
  const review = await contentReview(run, rr.spec, policy);
  rr.spec = markMature(review.spec, policy);
  if (review.violations.length) run.notes.push(`content review: ${review.rewritten.length} lines rewritten, ${review.stripped.length} removed for the content limits`);

  /* ------------------------------------------------------------ assets */
  const fin = await assets.finish(rr.spec);
  const thumbUrl = await assets.titleCard;
  await run.progress("assets", "done", 95, thumbUrl ? { reveal: { titleCardUrl: thumbUrl } } : {});

  /* --------------------------------- visual check, controls, the card (finish.ts) */
  await run.progress("publish", "running", 96, { note: "Final look" });
  // A name the finished game still shares with a close published game is reported, never renamed in code (it sits inside dialogue).
  run.notes.push(...collisionNotes(fin.spec, run.takenNames));
  let cost = meter.total();
  const simplified = rr.ladder.steps.length;
  const done = await finishGame({
    run, report: rr.report, assets: { spec: fin.spec, resolved: fin.resolved }, visual: true, assetJob: assets,
    ...(input.controls ? { controls: input.controls } : {}),
    card: { axes: axesRecord(axes), prompt: input.prompt, mature: !!policy.mature, repair: { rounds: rr.rounds, ...(run.open ? { ladder: { path: rr.ladder.path, cut: rr.ladder.cut.length, simplified } } : {}) } },
    ready: async () => {
      cost = meter.total();
      await run.progress("publish", "done", 100, { note: "Ready" });
    },
  });
  const { bundle, reference, reuse } = done;
  const visual = done.visual!;

  const output: PipelineOutput = { bundle, report: rr.report, cost, ...(thumbUrl ? { thumbUrl } : {}), ...(rr.changes.length ? { changes: rr.changes } : {}), ...(reference ? { reference } : {}), ...(reuse ? { reuse } : {}) };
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

/**
 * The bundle the game is played from: the spec, its art and the balance multipliers, plus what the chosen
 * difficulty's human profile found (`report.human`, when the human stage ran) so the creator can be told
 * and the telemetry export can compare it with real play.
 */
export function gameBundle(spec: GameSpec, assets: GameBundle["assets"], report: Pick<VerifyReport, "balance" | "human">): GameBundle {
  return { spec, assets, balance: report.balance ?? {}, ...(report.human ? { human: report.human } : {}) };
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

/** Marks each of these stages done if this run left it running. */
async function closeRunning(run: Run, stages: StageId[], pct: number): Promise<void> {
  for (const s of stages) if (run.stageStatus?.get(s) === "running") await run.progress(s, "done", pct);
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
  const { output, debug } = await runPipelineDetailed(input, host);
  return { ...output, record: buildRecordOf(output, debug) };
}

/**
 * The build record the host keeps for operators (issue #47): the report, the ladder, the notes and the
 * game as written. Built from what the run already returns; the routing and world-slot strings stay in debug.
 */
export function buildRecordOf(output: PipelineOutput, debug: PipelineDebug): BuildRecord {
  return {
    notes: debug.notes, timings: debug.timings, totalMs: debug.totalMs, report: output.report,
    repair: debug.repair, breakdown: debug.breakdown, text: debug.text, sections: debug.sections,
  };
}
