/**
 * The plan phase (docs/FLESHOUT.md, O1 and P1): write or revise the plan of a game
 * without building it, and check a creator's free text.
 *
 * - runPlan writes the brief and, for an open world, the story bible, and returns them
 *   as a GamePlan in plain words plus the opaque state (stages/plan-state.ts) the build
 *   starts from. With input.plan and input.planChanges it revises that plan: the latest
 *   change request is checked like a prompt first (a refused one leaves the plan as it
 *   was), then the brief is rewritten to honour every request so far and the bible is
 *   written again from it.
 * - runPipeline with input.plan builds that state instead of writing a new brief (run.ts).
 * - checkNotes checks free text the way intake checks a prompt (the content limits, and
 *   the mature themes it adds). It never rewrites the text.
 */
import { fleshPlan, fleshSystems } from "./authoring/flesh";
import { decidedCamera, specMinutes } from "./authoring/axes";
import type { CheckNotes, GamePlan, JobCost, PipelineHost, PipelineInput, PlanOutput, RunPlan } from "@gen/spec";
import { BRIEF_EXTRA_KEYS, briefSchema, type BriefOut } from "./authoring/schemas";
import type { StoryOut } from "./authoring/story";
import { briefSystem } from "./prompts/stages";
import { reviseUser } from "./prompts/story";
import { scrubText } from "./protected";
import { CostMeter } from "./providers/cost";
import type { Models } from "./providers/types";
import { pick } from "./schema/builder";
import { prepareRun, planStateOf, PipelineError, type RunDeps } from "./run";
import type { Run } from "./stages/context";
import { designContext, stageBrief, withNotes } from "./stages/design";
import { storedContext } from "./context/stored";
import { withReferenceBlock } from "./reference/block";
import { intake } from "./stages/intake";
import { isPlanState, type PlanState } from "./stages/plan-state";
import { stageStory } from "./stages/story";
import { RefusalError } from "./util/retry";
import { clip } from "./util/text";
import { budgetOf } from "./util/budget";
import { timed } from "./stages/context";
import type { Clock } from "./util/clock";

export { isPlanState, type PlanState };

export async function runPlanDetailed(input: PipelineInput, host: PipelineHost, deps: RunDeps = {}): Promise<PlanOutput> {
  const before = planStateOf(input);
  const changes = (input.planChanges ?? []).map((c) => c.trim()).filter(Boolean);
  const revising = !!before && changes.length > 0;
  // The progress screen shows the job while the plan is written (issue #113): the design stage runs with a plain
  // note from the start, before the names check and the model calls, and is done when the plan is ready.
  await planProgress(host, "running", PLAN_PCT.start, revising ? "Revising the plan with your change" : "Writing the plan");
  const { run, state, meter } = await prepareRun(input, host, deps);

  // Revising: the newest change request is checked the way a prompt is. A refused one leaves the plan as it was.
  if (before && changes.length) {
    const check = await checkNotesWith(changes[changes.length - 1]!, host, { ...(deps.models ? { models: deps.models } : {}), clock: run.clock });
    if (!check.ok) {
      return { ok: false, refusal: check.refusal ?? "That change can't be made here.", plan: gamePlanOf(before, run), state: before, cost: addCost(meter.total(), check.cost) };
    }
    const brief = await reviseBrief(run, before, changes);
    run.creatorNotes = [run.creatorNotes, ...changes.map((c) => `Change asked for: ${c}`)].filter(Boolean).join("\n");
    if (run.open) await run.progress("brief", "running", PLAN_PCT.story, { note: "Revising the story" });
    const story = run.open ? await stageStory(run, brief) : null;
    await run.progress("brief", "done", PLAN_PCT.ready, { note: "Plan ready" });
    const next: PlanState = { ...before, brief, story: story ?? (run.open ? before.story : null), changes: [...before.changes, ...changes.filter((c) => !before.changes.includes(c))] };
    return { ok: true, plan: gamePlanOf(next, run), state: next, cost: addCost(meter.total(), check.cost) };
  }
  if (before) return { ok: true, plan: gamePlanOf(before, run), state: before, cost: meter.total() };

  // A new plan: the brief (the mid model writes it when the top model fails), then the bible of an open world.
  let brief: BriefOut;
  try {
    brief = await stageBrief(run);
  } catch (err) {
    if (err instanceof RefusalError) throw new PipelineError("This idea can't be made into a game here. Try a different one?");
    run.log(`[brief] failed: ${String((err as Error).message).slice(0, 200)}`);
    brief = await stageBrief(run, "mid");
  }
  if (run.open) await run.progress("brief", "running", PLAN_PCT.story, { note: "Writing the story" });
  const story = run.open ? await stageStory(run, brief) : null;
  await run.progress("brief", "done", PLAN_PCT.ready, { note: "Plan ready" });
  const next: PlanState = { v: 1, intake: state, answers: input.answers ?? {}, ...(run.creatorNotes ? { notes: run.creatorNotes } : {}), brief, story, changes: [] };
  return { ok: true, plan: gamePlanOf(next, run), state: next, cost: meter.total() };
}

/** Overall progress while the plan is written: past intake (5), well short of the build's brief (20). */
const PLAN_PCT = { start: 8, story: 12, ready: 15 } as const;

/** A progress update that never fails the plan (the host may be down for a moment). */
async function planProgress(host: PipelineHost, status: "running" | "done", pct: number, note: string): Promise<void> {
  await host.progress({ stage: "brief", status, pct, note }).catch(() => {});
}

export const runPlan: RunPlan = (input, host) => runPlanDetailed(input, host);

/** The brief rewritten to honour the change requests (top model; the mid model if it fails). */
async function reviseBrief(run: Run, before: PlanState, changes: string[]): Promise<BriefOut> {
  const full = briefSchema(run.axes.view, !!run.open).json;
  const coreKeys = Object.keys(full.properties ?? {}).filter((k) => !(BRIEF_EXTRA_KEYS as readonly string[]).includes(k));
  const call = (role: "top" | "mid") =>
    timed(run, "plan_revise", () =>
      run.models.json<BriefOut>({
        role, label: role === "top" ? "plan_revise" : "plan_revise_mid", system: briefSystem(run.axes.view, !!run.open), context: withReferenceBlock(designContext(run), storedContext(run, "brief")),
        user: withNotes(reviseUser(JSON.stringify(before.brief), before.story ? JSON.stringify(before.story) : "", changes), before.notes),
        schema: pick(full, coreKeys), schemaName: "brief", effort: "medium", maxTokens: 16000, timeoutMs: run.deadline.callTimeout(budgetOf(run).storyMs),
      }),
    );
  try {
    return { ...(await call("top")), checklist: [], designNotes: [], titleCard: "" };
  } catch (err) {
    if (err instanceof RefusalError) throw new PipelineError("That change can't be made here.");
    run.log(`[plan_revise] failed: ${String((err as Error).message).slice(0, 200)}`);
    return { ...(await call("mid")), checklist: [], designNotes: [], titleCard: "" };
  }
}

/* ---------------------------------------------------------------- the plan in plain words */

const SYSTEMS: Record<string, string[]> = {
  city: ["Cars and bikes to steal and drive", "Police and a wanted level", "Gangs that hold their own turf", "Guns, ammo and money to spend"],
  survival: ["Gather wood, stone and ore", "Craft better tools tier by tier", "Build a home with a bed and stations", "Nights that get dangerous"],
  both: ["Cars to steal and drive", "Police and a wanted level", "Gather, craft and build", "Nights that get dangerous"],
  core: ["Missions from people on the map", "Ride or sail between districts", "A shop that sells better gear"],
};

const CALM_SYSTEMS: Record<string, string[]> = {
  city: ["Cars and bikes to drive", "Work from people on the map, and money to spend"],
  survival: ["Gather wood, stone and ore", "Craft better tools tier by tier", "Build a home with a bed and stations"],
  both: ["Cars to drive", "Gather, craft and build"],
  core: ["Missions from people on the map", "Ride or sail between districts", "A shop that sells better gear"],
};
const FIGHTING = /\b(?:guns?|police|gangs?|guards|armour|steal|rob|dangerous)\b/i;
const calmLine = (line: string): string => line.replace(" and fight beside you", "").replace("fares, deliveries and bounties", "fares and deliveries");

/** The plan as the creator sees it: plain words from the brief and the story bible, with protected names scrubbed. */
export function gamePlanOf(state: PlanState, run: Pick<Run, "open" | "axes" | "notes">): GamePlan {
  const b = state.brief;
  const s = state.story;
  const t = (x: unknown, n: number) => scrubText(clip(String(x ?? ""), n));
  const cast = s?.cast?.length
    ? s.cast.map((c) => ({ name: t(c.name, 40), role: t(c.role, 60), about: t(c.wants, 200) }))
    : (b.cast ?? []).map((c) => ({ name: t(c.name, 40), role: t(c.role, 60), about: t(c.concept, 200) }));
  const story: GamePlan["story"] = s?.acts?.length
    ? [
        ...s.acts.map((a) => {
          const titles = (a.missions ?? []).map((m) => m.title).filter(Boolean);
          return { title: t(a.title, 60), about: t(`${a.intro}${titles.length ? ` Missions: ${titles.join(", ")}.` : ""}`.trim(), 400) };
        }),
        ...(s.finale?.title ? [{ title: t(s.finale.title, 60), about: t(s.finale.beat, 300) }] : []),
      ]
    : (b.beats ?? []).map((x, i) => ({ title: `Part ${i + 1}`, about: t(x, 300) }));
  // The family's core systems, then the ones the sheet decided (docs/FLESHOUT.md). The loop has its own line (#104).
  const flesh = run.open ? fleshSystems(fleshPlan(run.open, run.axes)) : [];
  const calm = run.axes.combat === "none";
  const core = run.open ? (calm ? CALM_SYSTEMS : SYSTEMS)[run.open] ?? [] : [];
  const systems = [...core, ...(calm ? flesh.map(calmLine).filter((line) => !FIGHTING.test(line)) : flesh)];
  if (s?.endings?.length) systems.push(`A story in ${s.acts?.length || 3} acts with ${s.endings.length} endings`);
  return {
    title: t(b.title, 60),
    pitch: t([b.tagline, s?.premise || b.fantasy].filter(Boolean).join(" "), 400),
    loop: t(b.loop, 300),
    view: run.open ? "open" : run.axes.view,
    // The camera the spec will start in (compile's decidedCamera; absent there means overhead).
    ...(run.open ? { camera: decidedCamera(run.axes, true).camera ?? "overhead" } : {}),
    places: (b.regions ?? []).map((r) => ({ name: t(r.name, 40), about: t(r.purpose, 200) })),
    cast: [{ name: t(b.player?.name, 40), role: "You", about: t(s?.player?.want || b.player?.concept, 200) }, ...cast].filter((c) => c.name).slice(0, 13),
    story,
    systems: systems.filter(Boolean),
    // The same figure compile writes to meta.minutes (#117).
    minutes: specMinutes(run.axes, b.minutes, !!run.open),
    ...(run.notes.length ? { caveats: run.notes.map((n) => t(n, 200)) } : {}),
  };
}

/* ---------------------------------------------------------------- free-text check */

export interface CheckNotesDeps {
  models?: Models;
  meter?: CostMeter;
  clock?: Clock;
}

/** checkNotes with injectable models (tests). */
export async function checkNotesWith(text: string, host: PipelineHost, deps: CheckNotesDeps = {}): ReturnType<CheckNotes> {
  const t = text.trim();
  const zero: JobCost = { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 };
  if (!t) return { ok: true, cost: zero };
  // Intake's own checks (moderation and the small model), with its progress kept off the job's stages.
  const quiet: PipelineHost = { ...host, progress: async () => {} };
  const r = await intake(t, quiet, { ...(deps.models ? { models: deps.models } : {}), meter: deps.meter ?? new CostMeter(), ...(deps.clock ? { clock: deps.clock } : {}) });
  return { ok: r.ok, ...(r.ok ? {} : { refusal: r.refusal ?? "That note can't be used here." }), ...(r.mature?.length ? { mature: r.mature } : {}), cost: r.cost ?? zero };
}

export const checkNotes: CheckNotes = (text, host) => checkNotesWith(text, host);

function addCost(a: JobCost, b: JobCost): JobCost {
  return { usd: a.usd + b.usd, tokensIn: a.tokensIn + b.tokensIn, tokensOut: a.tokensOut + b.tokensOut, images: a.images + b.images };
}

export type { StoryOut };
