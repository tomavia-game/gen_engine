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
import { parseSpec, referenceCheckNote, type BuildRecord, type GameBundle, type GameSpec, type PipelineHost, type PipelineInput, type PipelineOutput, type ReferenceCheckSummary, type Reveal, type StageId, type VerifyReport } from "@gen/spec";
import { applyAnswers, isIntakeState, type IntakeState } from "./authoring/axes";
import type { BriefOut, SkeletonOut } from "./authoring/schemas";
import { AssetJob } from "./assets/resolve";
import { thinArtNote } from "./assets/culture";
import { compile } from "./compile/compile";
import { finishGame } from "./finish";
import { decompile } from "./compile/decompile";
import { ladderNote } from "./compile/open/tiers";
import { CostMeter } from "./providers/cost";
import { createModels, paceProfile, timeProfile } from "./providers/router";
import { openCallsFor, Pace } from "./providers/pace";
import { decide, measurePace, paceLine, projectSeconds, slowFail, SLOW_OPEN_CHANGE, SLOW_OPEN_PROGRESS, wallMs, WALL_MARGIN_MS } from "./stages/pace-plan";
import type { Models } from "./providers/types";
import { idPlan, stageBrief, stageBriefExtras, stageSkeleton } from "./stages/design";
import { openFamilyOf, openWorldsEnabled, regionalFallback, stageBriefOpen, stageOpenParts } from "./stages/open";
import { stageNarrative, stageRules, stageTables, startEarlyFill } from "./stages/fill";
import { intake } from "./stages/intake";
import { movesPreference, unsupportedNote } from "./stages/unsupported";
import { SOLITARY_PREFERENCE } from "./stages/solitary";
import { PHOTO_LINE, animalsPreference, askedAnimals, asksPhotos, noAnimalsTicked, withAnimalPromise } from "./stages/animals";
import { makePreference, makeRequest, makingRef, withMakePromise } from "./stages/making";
import { verbsPreference } from "./stages/verbs";
import { readPreference, readRequest, withReadPromise } from "./stages/reading";
import { factPreference, teachRequest, withFactPromise } from "./stages/teach";
import { build, verifyAndRepair, type RepairResult } from "./stages/repair";
import { artSpec, withSheetPromises } from "./stages/promises";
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
import { OPEN_BUDGET, REGIONAL_BUDGET, WALL_SLACK_MS, budgetOf } from "./util/budget";
import { axesRecord } from "./reference/axes";
import { referenceCheck } from "./reference/check";
import { REFERENCE_TUNING } from "./reference/similarity";
import { startStateImages } from "./visuals/act";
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
  crashes?: Run["crashes"];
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
  /** What the reference check did (absent for a host that keeps no library). */
  references?: ReferenceCheckSummary;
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
  /** A slow text model's measured pace (SubQ runs only; providers/pace.ts). */
  pace?: Pace;
  /** Lines for the job's changes decided before the build (a slow model's open world made regional). */
  changes: string[];
  /** When the job started (clock ms), for the wall. */
  startedAt: number;
  /** Where the pace lines go (SubQ runs): the run's log, else console.info. */
  paceLog?: (line: string) => void;
}

/**
 * Shared by runPipeline and runPlan. The intake state comes from the reviewed plan, the
 * input, or a fresh intake call. Open worlds get the longer budget (util/budget.ts).
 */
export async function prepareRun(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<Prepared> {
  const clock = deps.clock ?? realClock;
  const meter = deps.meter ?? new CostMeter();
  const log = deps.log ?? (() => {});
  const jobStart = clock.now();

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
    preferences = [...preferences, `The prompt asks for ${state.unsupported.asked}, which this engine cannot make (that takes ${state.unsupported.missing}, which the engine does not have). Make the kind of game chosen above, and never promise the missing part in the game's text.`];
  }
  // "I am alone" (stages/solitary.ts, #102): the brief keeps the cast to voices and traces, and the checklist says so.
  if (state.solitary) {
    preferences = [...preferences, SOLITARY_PREFERENCE];
    axes = { ...axes, solitary: true };
  }
  const teach = teachRequest(input.prompt) || teachRequest(planned?.notes ?? input.notes ?? "");
  if (teach) {
    preferences = [...preferences, factPreference(teach)];
    axes = { ...axes, facts: teach };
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
  const moves = movesPreference(input.prompt, axes.view, !!family);
  if (moves) preferences = [...preferences, moves];
  const verbs = verbsPreference(input.prompt, !!family);
  if (verbs) preferences = [...preferences, verbs];
  // A slower text model's profile stretches the budget's deadline and every call cap (providers/subq.ts); 1 and 1 otherwise.
  const scales = timeProfile(host.env);
  // SubQ runs also measure the model's pace as they go (providers/pace.ts): what is left of the caps and
  // the deadline stretches with it, up to the worker's wall. Every other run has no pace and no stretch.
  const ps = paceProfile(host.env);
  const pace = ps ? new Pace({ tunedTokS: ps.tunedTokS, assumedTokS: ps.assumedTokS, maxFactor: ps.maxFactor }) : undefined;
  pace?.seed(state.pace);
  const wall = wallMs(host.env);
  const explicitMs = deps.deadlineMs ?? (Number(host.env.PIPELINE_DEADLINE_MS) || undefined);
  const makeDeadline = (fam: string) => {
    const budget = budgetOf(fam ? { open: fam } : {});
    const base = explicitMs ?? Math.round(budget.deadlineMs * scales.deadlineScale);
    if (!pace || !ps) return new Deadline(clock, base, scales.callScale);
    // The stretched deadline leaves room before the wall for the ladder's grace and the review's floor.
    const maxTotalMs = wall - budget.ladderGraceMs - budget.reviewFloorMs - WALL_SLACK_MS - (clock.now() - jobStart);
    return new Deadline(clock, base, scales.callScale, {
      call: () => (ps.fixedCall ? 1 : pace.stretch()),
      deadline: () => (ps.fixedDeadline || explicitMs !== undefined ? 1 : pace.stretch()),
      maxTotalMs,
    });
  };
  let deadline = makeDeadline(family);
  const baseModels = deps.models ?? createModels({ env: host.env, meter, clock, canRetry: () => deadline.has(25_000), log, ...(pace ? { pace, runLeftMs: () => deadline.remaining() } : {}) });
  const changes: string[] = [];
  // The pace lines reach the Lambda's log even though the server passes no log (SubQ runs only).
  const paceLog = deps.log ?? ((line: string) => console.info(line));
  if (applied.choices.dropped) (changes.push(...applied.choices.dropped), openNotes.push(...applied.choices.dropped));
  if (state.fromWords) openNotes.push("intake: the model gave no answer in time, so the design choices started from the prompt's plain words");
  if (pace && ps && planned && !state.slowRegional) {
    // A reviewed plan is built as approved: the decision was taken when the plan was written.
    paceLog(`[models] subq pace=${Math.round(pace.tokS())} tok/s${pace.known() ? "" : " (assumed)"} scale=${pace.factor().toFixed(1)} open=${openCalls(pace, ps)} plan=${family ? "open" : "regional"} (as planned)`);
  } else if (pace && ps) {
    // Decide before the expensive part (stages/pace-plan.ts): nothing measured yet and an open world asked
    // for, so one small call measures the pace first (intake's call usually times out while thinking).
    if (family && !pace.known() && !state.slowRegional) await measurePace(baseModels);
    const asked = family ? "open" : "regional";
    const d = state.slowRegional && family ? { ...decide("regional", pace, clock.now() - jobStart, wall), plan: "regional" as const } : decide(asked, pace, clock.now() - jobStart, wall);
    paceLog(paceLine(d, pace, openCalls(pace, ps), asked, pace.known()));
    if (d.plan === "fail") {
      await host.progress({ stage: "brief", status: "failed", pct: 100, note: "Out of time", cost: meter.total() }).catch(() => {});
      throw slowFail();
    }
    if (asked === "open" && d.plan === "regional") {
      openNotes.push(`open world (${family}) requested but the text model ran at ${Math.round(d.tokS)} output tokens a second, so an open world would need about ${Math.round(d.openS)} s of the ${Math.round(d.leftS)} s left before the ${Math.round(wall / 1000)} s wall; made a regional top-view adventure`);
      changes.push(SLOW_OPEN_CHANGE);
      state = { ...state, slowRegional: true };
      axes = regionalFallback(axes);
      family = "";
      deadline = makeDeadline(family);
      await host.progress({ stage: "brief", status: "running", pct: 6, note: SLOW_OPEN_PROGRESS, cost: meter.total() }).catch(() => {});
    }
  }
  const making = family ? null : makeRequest(input.prompt) ?? makeRequest(planned?.notes ?? input.notes ?? "");
  if (making) {
    preferences = [...preferences, makePreference(making)];
    axes = { ...axes, makes: makingRef(making) };
  }
  const reads = readRequest(input.prompt) || readRequest(planned?.notes ?? input.notes ?? "");
  if (reads) {
    preferences = [...preferences, readPreference(reads, !!family)];
    axes = { ...axes, reads };
  }
  const animals = family ? askedAnimals([input.prompt, planned?.notes ?? input.notes ?? ""].filter(Boolean).join(" ")) : [];
  const offered = state.questions.some((q) => state.questionAxis[q.id] === "features" && q.default.split(",").includes("animals"));
  if (animals.length && offered && axes.features && !axes.features.includes("animals")) changes.push(noAnimalsTicked(animals));
  else if (animals.length) {
    preferences = [...preferences, animalsPreference(animals, asksPhotos(input.prompt))];
    axes = { ...axes, animals };
    if (asksPhotos(input.prompt)) changes.push(PHOTO_LINE);
  }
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
    ...(policy.mature ? { themes: [...policy.themes] } : {}),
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
  return { run, state, models, meter, deadline, policy, changes, startedAt: jobStart, ...(pace ? { pace, paceLog } : {}) };
}

function openCalls(pace: Pace, ps: NonNullable<ReturnType<typeof paceProfile>>): number {
  return openCallsFor(pace.factor(), ps.maxConcurrent, ps.maxOpen);
}

/**
 * After the brief, on a slow model: if even what is left of a regional game cannot finish before the
 * wall, stop now with the plain message rather than at the wall. An open world goes on (it was planned
 * to fit; the deadline is capped and the ladder cuts what does not).
 */
async function checkAfterBrief(run: Run, pace: Pace | undefined, jobStartMs: number, say: (line: string) => void = run.log): Promise<void> {
  if (!pace) return;
  const leftS = (wallMs(run.host.env) - WALL_MARGIN_MS - (run.clock.now() - jobStartMs)) / 1000;
  const needS = projectSeconds(run.open ? "open" : "regional", pace.tokS(), ["brief"]);
  const stop = pace.known() && !run.open && needS > leftS;
  say(`[models] subq pace=${Math.round(pace.tokS())} tok/s${pace.known() ? "" : " (assumed)"} after the brief: scale=${pace.stretch().toFixed(1)} deadline=${Math.round(run.deadline.totalMs / 1000)} s, ${run.open ? "open world" : "regional"} needs ~${Math.round(needS)} s more, ${Math.round(leftS)} s left${stop ? "; stopping" : ""}`);
  if (!stop) return;
  await run.progress("brief", "failed", 100, { note: "Out of time" });
  throw slowFail();
}

export async function runPipelineDetailed(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<{ output: PipelineOutput; debug: PipelineDebug }> {
  const { run, models, meter, deadline, policy, pace, changes: upFront, startedAt, paceLog } = await prepareRun(input, host, deps);
  const planned = planStateOf(input);
  const axes = run.axes;
  const withPromises = <T extends { checklist?: unknown[] }>(b: T): T => withAnimalPromise(withMakePromise(withReadPromise(b, axes.reads), axes.makes), axes.animals);

  /* ------------------------------------------- the reference check (docs/REFERENCES.md) */
  // Alongside the brief: the closest published games, or null when none is close enough (then nothing below
  // changes by a byte). A host without a reference library makes no call at all.
  const hasLibrary = !!host.loadReferences || !!host.saveReference;
  // PIPELINE_REFERENCES (reference/mode.ts): "off" makes no check, "art" (the default) hides the set-ups from the stages.
  const refMode = referenceMode(host.env);
  const referencesReady = refMode === "off" ? Promise.resolve(null) : referenceCheck({ host, axes: axesRecord(axes), ...(run.open ? { open: run.open } : {}), prompt: input.prompt, mature: !!policy.mature, log: run.log, report: (s) => (run.referenceCheck = { mode: refMode, ...s }) }).catch((err) => {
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
  await checkAfterBrief(run, pace, startedAt, paceLog);
  // Checklist, loading-screen notes and the title-card scene arrive while the skeleton is written.
  const extras = stageBriefExtras(run, brief).then(async (x) => {
    Object.assign(brief, x);
    if (x.designNotes.length) await run.progress("skeleton", "running", 23, { reveal: { notes: x.designNotes.map((n) => clip(n, 90)).slice(0, 4) } });
  });

  run.references = packForMode(await referencesReady, refMode);
  // A library that could not be read is a fault and is written down; "nothing close enough" is not.
  // One note in every case a library exists (off, unread, empty, nothing close, used), so the record of a job
  // always says what the check did. What the game then took is added when it is finished (finish.ts).
  if (refMode === "off" && host.loadReferences) run.referenceCheck = { mode: "off", state: "off", cards: 0, compared: 0, bar: REFERENCE_TUNING.useAt };
  if (run.referenceCheck) run.notes.push(referenceCheckNote(run.referenceCheck));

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
  const preview = compile({ seed: run.seed, axes, brief: withPromises(brief), skeleton: rawSkeleton, open: rawOpen });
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
  assets.startEarly(preview.spec, { settled: extras.then(() => artSpec(preview.spec, brief, axes, (promised) => compile({ seed: run.seed, axes, brief: withPromises(promised), skeleton: rawSkeleton, open: rawOpen }).spec)) });
  // The visual plan's state images of the early sprites (PIPELINE_STATE_IMAGES=1 only) start as soon as those sprites exist.
  const stateImageStart = startStateImages(run, assets, preview.spec);
  await run.progress("fill", "running", 48, { note: "Writing dialogue, encounters and text" });
  const [narrative, rules, encounters, tables] = await Promise.all([stageNarrative(run, brief, preview.spec), stageRules(run, brief, preview.spec), early.encounters, stageTables(run, brief, preview.spec)]);
  skeleton.rules = rules?.rules ?? [];
  if (rules?.facts) skeleton.facts = rules.facts;
  if (rules?.readings) skeleton.readings = rules.readings;
  const fill = { narrative, encounters, tables };
  await run.progress("fill", "done", 72);

  /* ----------------------------------------------------- verify / repair */
  await extras;
  Object.assign(brief, withPromises(withFactPromise(brief, axes.facts)));
  /* ------------------------------------- text: checks, comprehension, repair */
  await run.progress("fill", "running", 74, { note: "Checking the game's text" });
  const text = await textPass(run, { brief, skeleton, ...fill, ...(canonical.open ? { open: canonical.open } : {}) });
  // The sheet's "no fighting" is a promise the repair keeps (stages/promises.ts), whether or not the brief wrote it down.
  const sections: Sections = withSheetPromises(text.sections, axes);
  // The text check is the last part of the fill: close it before verification starts, so the progress
  // screen's first running stage is the one actually working (issue #112).
  await run.progress("fill", "done", 76);
  if (deps.stopAfter === "static") return staticOnly(run, sections, text, models, meter, deadline, assets, policy, upFront);
  let rr: RepairResult;
  try {
    rr = await verifyAndRepair(run, sections);
  } catch (err) {
    // The authored sections go with a failure so the game can be replayed through verification (scripts/replay.ts).
    if (err instanceof PipelineError) err.detail = { ...err.detail, stage: run.stageStatus?.get("repair") === "running" ? "repair" : "verify", ...(run.crashes?.length ? { crashes: run.crashes } : {}), notes: run.notes, ...(run.referenceCheck ? { references: run.referenceCheck } : {}), text: { ...text, sections: undefined }, sections };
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
    run, report: rr.report, assets: { spec: fin.spec, resolved: fin.resolved }, visual: true, assetJob: assets, stateImages: stateImageStart,
    ...(input.controls ? { controls: input.controls } : {}),
    card: { axes: axesRecord(axes), prompt: input.prompt, mature: !!policy.mature, repair: { rounds: rr.rounds, ...(run.open ? { ladder: { path: rr.ladder.path, cut: rr.ladder.cut.length, simplified } } : {}) } },
    ready: async () => {
      cost = meter.total();
      await run.progress("publish", "done", 100, { note: "Ready" });
    },
  });
  const { bundle, reference, reuse, visuals } = done;
  const visual = done.visual!;
  const thinArt = thinArtNote(bundle.spec, bundle.assets, assets.planView().manifest);
  const changes = [...upFront, ...rr.changes, ...done.changes, ...(thinArt ? [thinArt] : [])];

  const output: PipelineOutput = { bundle, report: rr.report, cost, ...(thumbUrl ? { thumbUrl } : {}), ...(changes.length ? { changes } : {}), ...(reference ? { reference } : {}), ...(reuse ? { reuse } : {}), ...(visuals ? { visuals } : {}) };
  return {
    output,
    debug: {
      ...(run.crashes?.length ? { crashes: run.crashes } : {}),
      timings: run.timings, notes: run.notes, sections: rr.sections, routing: models.routing(), breakdown: meter.breakdown(),
      repair: { rounds: rr.rounds, degraded: rr.degraded, compileRepairs: rr.compileRepairs, ladder: rr.ladder }, visual,
      text: { issuesBefore: text.issuesBefore, issuesAfter: text.issuesAfter, comprehension: text.comprehension, rewritten: text.rewritten, fallback: text.fallback, ...(text.skipped ? { skipped: text.skipped } : {}) }, worldSlots: fin.worldError ? `unavailable: ${fin.worldError}` : "worldgen",
      totalMs: deadline.elapsed(),
      ...(run.referenceCheck ? { references: run.referenceCheck } : {}),
    },
  };
}

/** The stopAfter "static" ending: one build and static verification, the authored game as it stands. */
async function staticOnly(run: Run, sections: Sections, text: TextPassResult, models: Models, meter: CostMeter, deadline: Deadline, assets: AssetJob, policy: ReturnType<typeof policyFor>, changes: string[] = []): Promise<{ output: PipelineOutput; debug: PipelineDebug }> {
  const built = build(run, sections);
  const v = await runVerify(built.spec, { staticOnly: true });
  void assets;
  for (const n of run.notes) v.report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: n });
  for (const r of built.repairs) v.report.issues.push({ code: "compile.repair", severity: "info", path: "", message: r, fixed: true });
  await run.progress("publish", "done", 100, { note: "Stopped after static checks" });
  return {
    output: { bundle: { spec: markMature(v.spec, policy), assets: { version: 1, slots: {} } as unknown as GameBundle["assets"], balance: {} }, report: v.report, cost: meter.total(), ...(changes.length ? { changes } : {}) },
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
    ...(debug.references ? { references: debug.references } : {}),
    ...(debug.crashes?.length ? { crashes: debug.crashes } : {}),
  };
}
