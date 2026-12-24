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
  report: VerifyReport;
  assets: { spec: GameSpec; resolved: ResolvedAssets };
  controls?: ControlsSpec;
  previous?: GameBundle;
  keepHuman?: boolean;
  visual?: boolean;
  assetJob?: AssetJob;
  stateImages?: ReadyImages;
  card?: Omit<Parameters<typeof buildReferenceCard>[0], "bundle" | "report">;
  ready?: () => Promise<void>;
}

export interface Finished {
  bundle: GameBundle;
  visual?: VisualResult;
  reference?: PipelineOutput["reference"];
  reuse?: PipelineOutput["reuse"];
  visuals?: PipelineOutput["visuals"];
  changes: string[];
}

export function finishControls(spec: GameSpec, controls: ControlsSpec | undefined, previous: GameBundle | undefined): GameSpec {
  return applyControls(spec, controls ?? previous?.spec.controls);
}

export function finishHuman(report: VerifyReport, previous: GameBundle | undefined, keepHuman: boolean | undefined): Pick<GameBundle, "human"> {
  if (report.human) return { human: report.human };
  return keepHuman && previous?.human ? { human: previous.human } : {};
}

export async function finishGame(i: FinishInput): Promise<Finished> {
  const { run, report } = i;
  const bundle: GameBundle = { spec: i.assets.spec, assets: i.assets.resolved, balance: report.balance ?? {} };

  const planActs = i.assetJob ? await actOnPlan(run, i.assetJob, bundle, i.stateImages) : undefined;

  let visual: VisualResult | undefined;
  if (i.visual) {
    visual = await visualCheck(run, bundle);
    if (visual.applied.length) bundle.spec = parseSpec(bundle.spec);
  }
  bundle.spec = finishControls(bundle.spec, i.controls, i.previous);
  Object.assign(bundle, finishHuman(report, i.previous, i.keepHuman));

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
  if (used && run.referenceCheck?.state === "used") {
    run.referenceCheck.took = { art: used.art, world: used.world ?? 0, sprites: used.sprites, setups: used.combinations };
    const note = referenceCheckNote(run.referenceCheck);
    run.notes.push(note);
    report.issues.push({ code: "pipeline.note", severity: "info", path: "", message: note });
  }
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
