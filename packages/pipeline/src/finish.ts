/**
 * One way to finish a game (design review 1, ruling 1).
 *
 * A new game (run.ts) and a revision (revise/run.ts) both end here, so a revised game can
 * never lack what a new game gets: the creator's controls, the human report, the visual
 * check, its reference card. Each step is a small function of its own and belongs to the
 * stream that wrote it; this file only fixes their order.
 *
 *   1. the bundle: the spec with its art applied, the resolved assets, the balance verification found
 *   2. the visual check (a new game; a revision takes no screenshots)
 *   3. controls (stream D): the design sheet's for a new game, the saved ones of the version being revised
 *   4. the human report (stream G): the one verification just produced, or the previous one when nothing
 *      that decides a fight was changed
 *   5. the job's notes go into the report
 *   6. the visual plan (stream B): base sprites for wrong-kind picks before the visual check, then its report
 *   6. the reuse note and the game's own reference card (stream F)
 *
 * State slots (stream B) are added inside asset resolution (AssetJob.finish), which both
 * callers go through before they come here.
 */
import { parseSpec, referenceCheckNote, type ControlsSpec, type GameBundle, type GameSpec, type PipelineOutput, type ResolvedAssets, type VerifyReport } from "@gen/spec";
import { madeSlots, unseenReport } from "./assets/placed";
import type { AssetJob } from "./assets/resolve";
import { applyControls } from "./compile/controls";
import { offeredCombinations } from "./reference/block";
import { buildReferenceCard } from "./reference/card";
import { withEmbedding } from "./reference/embed";
import { reuseNote, unreadNote } from "./reference/reuse";
import type { Run } from "./stages/context";
import { visualCheck, type VisualResult } from "./stages/visual";
import { actOnPlan, planReport } from "./visuals/act";
import type { ReadyImages } from "./visuals/stateImages";

export interface FinishInput {
  run: Run;
  /** The verification report of the spec being finished. */
  report: VerifyReport;
  /** What asset resolution returned: the spec with art applied, and the resolved slots. */
  assets: { spec: GameSpec; resolved: ResolvedAssets };
  /** A new game: the controls set on the design sheet (PipelineInput.controls). */
  controls?: ControlsSpec;
  /** A revision: the version being revised. Its saved controls are kept, and its human report when `keepHuman`. */
  previous?: GameBundle;
  /** A revision that changed nothing a fight depends on and did not run the human stage again keeps the previous report. */
  keepHuman?: boolean;
  /** Run the visual check (a new game). */
  visual?: boolean;
  /** The asset job of a new game, for what it took from published games (the reuse note). */
  assetJob?: AssetJob;
  /** Stream B: images the visual plan started early (run.ts, `startStateImages`); absent for a revision. */
  stateImages?: ReadyImages;
  /** What the reference card is told beyond the bundle (reference/card.ts). */
  card?: Omit<Parameters<typeof buildReferenceCard>[0], "bundle" | "report">;
  /** Called once the bundle is final and before the card is written (run.ts reports "Ready" here). */
  ready?: () => Promise<void>;
}

export interface Finished {
  bundle: GameBundle;
  visual?: VisualResult;
  reference?: PipelineOutput["reference"];
  reuse?: PipelineOutput["reuse"];
  /** Stream B: the visual plan's report on the finished bundle (needs `assetJob`). */
  visuals?: PipelineOutput["visuals"];
  changes: string[];
}

/** Step 3. The controls a finished game carries: the sheet's, or the ones saved on the version being revised. */
export function finishControls(spec: GameSpec, controls: ControlsSpec | undefined, previous: GameBundle | undefined): GameSpec {
  return applyControls(spec, controls ?? previous?.spec.controls);
}

/** Step 4. The human report a finished bundle carries. */
export function finishHuman(report: VerifyReport, previous: GameBundle | undefined, keepHuman: boolean | undefined): Pick<GameBundle, "human"> {
  if (report.human) return { human: report.human };
  return keepHuman && previous?.human ? { human: previous.human } : {};
}

export async function finishGame(i: FinishInput): Promise<Finished> {
  const { run, report } = i;
  const bundle: GameBundle = { spec: i.assets.spec, assets: i.assets.resolved, balance: report.balance ?? {} };

  // The visual plan acts before the visual check: base sprites for central slots whose pick is the wrong kind
  // of thing, then (only with PIPELINE_STATE_IMAGES=1) images for states that earned one (visuals/act.ts).
  const planActs = i.assetJob ? await actOnPlan(run, i.assetJob, bundle, i.stateImages) : undefined;

  let visual: VisualResult | undefined;
  if (i.visual) {
    visual = await visualCheck(run, bundle);
    if (visual.applied.length) bundle.spec = parseSpec(bundle.spec);
  }
  // Once, on the final spec (after repair and the visual check, so nothing recompiles them away).
  bundle.spec = finishControls(bundle.spec, i.controls, i.previous);
  Object.assign(bundle, finishHuman(report, i.previous, i.keepHuman));

  // Step 6 (stream B). The visual plan's report, no model call: which states the mechanics reach and how each is
  // drawn, and how well the base art fits, on the bundle that ships. A reachable state with no visual is an issue
  // in the report (visual.state_uncovered). A revision recomputes it here; it is never carried over.
  let visuals: PipelineOutput["visuals"];
  if (i.assetJob && planActs) {
    const plan = planReport(run, i.assetJob, bundle, planActs, report.issues);
    visuals = plan.visuals;
    report.issues = plan.issues;
  }

  const unseen = i.assetJob ? unseenReport(bundle.spec, [...i.assetJob.planView().generated.keys(), ...madeSlots(bundle.assets)]) : { issues: [], changes: [] };
  report.issues.push(...unseen.issues);

  if (visual?.skipped) run.notes.push(`visual check skipped: ${visual.skipped}`);
  for (const n of run.notes) report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: n });
  await i.ready?.();

  const used = i.assetJob && run.references
    ? { ...i.assetJob.reference.counts(bundle.assets), combinations: offeredCombinations(run.references, run.open ? ["skeleton", "encounters", "open"] : ["skeleton", "encounters"]) }
    : undefined;
  const reuse = run.referenceCheck?.state === "unread" ? unreadNote() : used ? reuseNote(run.references, used) : undefined;
  // What the game took from the close games, on the record beside what the check found (the earlier note stays).
  if (used && run.referenceCheck?.state === "used") {
    run.referenceCheck.took = { art: used.art, world: used.world ?? 0, sprites: used.sprites, setups: used.combinations };
    const note = referenceCheckNote(run.referenceCheck);
    run.notes.push(note);
    report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: note });
  }
  // The game's own card, for the library: what it is and what it is made of, never its story (reference/card.ts).
  // The embedding (one small call) is made only for a host that keeps a library.
  let reference: PipelineOutput["reference"];
  try {
    const card = buildReferenceCard({ bundle, report, ...i.card });
    const hasLibrary = !!run.host.loadReferences || !!run.host.saveReference;
    reference = hasLibrary ? await withEmbedding(card, run.host.env) : card;
  } catch (err) {
    run.log(`[references] card failed: ${String((err as Error).message).slice(0, 160)}`);
  }
  return { bundle, changes: unseen.changes, ...(visual ? { visual } : {}), ...(reference ? { reference } : {}), ...(reuse ? { reuse } : {}), ...(visuals ? { visuals } : {}) };
}
