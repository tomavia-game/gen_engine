/**
 * The one place @gen/server touches @gen/pipeline.
 *
 * The real pipeline exports `runIntake`, `runPipeline`, `runPlan`, `checkNotes` and (once stream E lands) `runRevision` (see
 * @gen/spec pipeline.ts). With PIPELINE=fake the fixture pipeline stands in;
 * PIPELINE=auto uses the real one when its exports are present (they are) and
 * PIPELINE=real fails loudly if they are missing.
 */
import * as realModule from "@gen/pipeline";
import type { CheckNotes, GameBundle, ReferenceCard, RunIntake, RunPipeline, RunPlan, RunRevision } from "@gen/spec";
import type { Config } from "../config";
import { fakeBuildReference, fakeCheckNotes, fakeRunIntake, fakeRunPipeline, fakeRunPlan, fakeRunRevision } from "./fake";

export interface PipelineImpl {
  name: "real" | "fake";
  runIntake: RunIntake;
  runPipeline: RunPipeline;
  /** Writes or revises the plan of a job started with review (docs/FLESHOUT.md, O1). */
  runPlan: RunPlan;
  /** Checks a creator's note or change request the way intake checks a prompt. */
  checkNotes: CheckNotes;
  /**
   * Revises a finished game from the creator's request (revision.ts; jobs/revise.ts runs it).
   * Optional so stand-ins written before revisions still type; absent, a revision job fails
   * with outcome "failed" and the game is untouched.
   */
  runRevision?: RunRevision;
  /**
   * The reference card of a stored bundle (gameId and version unset), for published games
   * that have none yet (references.ts). Absent from a pipeline that writes no cards.
   */
  buildReference?: BuildReference;
}

export type BuildReference = (bundle: GameBundle, env: Record<string, string | undefined>) => Promise<ReferenceCard>;

export const fakePipeline: PipelineImpl = { name: "fake", runIntake: fakeRunIntake, runPipeline: fakeRunPipeline, runPlan: fakeRunPlan, checkNotes: fakeCheckNotes, runRevision: fakeRunRevision, buildReference: fakeBuildReference };

/** Without a plan phase the worker builds straight away (jobs/run.ts falls back when runPlan throws). */
const noPlan: RunPlan = async () => {
  throw new Error("this pipeline has no plan phase");
};
/** A pipeline that predates revisions: the revision job fails with outcome "failed" and the game is untouched. */
const noRevision: RunRevision = async () => {
  throw new Error("this pipeline cannot revise games");
};
const ZERO = { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 };

function realPipeline(): PipelineImpl | null {
  // Read through a widened view: the module may not export these yet.
  const mod = realModule as Partial<{ runIntake: RunIntake; runPipeline: RunPipeline; runPlan: RunPlan; checkNotes: CheckNotes; runRevision: RunRevision; buildReference: BuildReference }>;
  if (typeof mod.runIntake === "function" && typeof mod.runPipeline === "function") {
    return {
      name: "real",
      runIntake: mod.runIntake,
      runPipeline: mod.runPipeline,
      runPlan: typeof mod.runPlan === "function" ? mod.runPlan : noPlan,
      // A pipeline without a notes check still takes notes: the brief's content rules hold for them like for the prompt.
      checkNotes: typeof mod.checkNotes === "function" ? mod.checkNotes : async () => ({ ok: true, cost: ZERO }),
      runRevision: typeof mod.runRevision === "function" ? mod.runRevision : noRevision,
      ...(typeof mod.buildReference === "function" ? { buildReference: mod.buildReference } : {}),
    };
  }
  return null;
}

export function selectPipeline(mode: Config["pipeline"]): PipelineImpl {
  if (mode === "fake") return fakePipeline;
  const real = realPipeline();
  if (real) return real;
  if (mode === "real") throw new Error("PIPELINE=real but @gen/pipeline does not export runIntake and runPipeline");
  console.warn("[gen/server] @gen/pipeline is not available yet; using the fake fixture pipeline");
  return fakePipeline;
}
