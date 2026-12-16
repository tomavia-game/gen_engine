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
import { fakeBuildReference, fakeReverify, fakeCheckNotes, fakeRunIntake, fakeRunPipeline, fakeRunPlan, fakeRunRevision } from "./fake";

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
  /** Absent from a pipeline that cannot re-verify stored games. */
  reverify?: Reverify;
}

/**
 * Verify a stored bundle again on the current build (balance and the human profile of its
 * difficulty) for republish.ts. `ok` with a bundle means the game is proved as that bundle
 * (same spec and assets unless verification's code fixes changed the spec; new balance and
 * human report). Not ok: nothing may be published.
 */
export type Reverify = (bundle: GameBundle, env: Record<string, string | undefined>, /** The host's play data, so the check reads the calibration a build reads (code review 5, h11). */ play?: { playData?(): Promise<{ lessons?: unknown; calibration?: unknown; index?: unknown } | null> }, /** sim "current": bring the game to the current simulation version (named games only; never by itself). */ opts?: { sim?: "current" }) => Promise<{ ok: boolean; /** Ok with opts.sim: what a player notices under the current simulation version, one line per rule. Absent when the version did not change. */ simChanged?: string[]; bundle?: GameBundle; notes: string[]; /** Ok, but with conditions the stored game already had, listed and not repaired: their codes. Absent when none. */ conditions?: string[]; /** Ok, as stored: the newer checks' code repairs were tried and not kept, because the playtest failed with them. */ repairsNotKept?: boolean; /** Not ok: the blocking verification issue codes, most frequent first. */ codes?: string[]; /** Ok, and the stored spec had to be repaired by the engine's own code fixes first: what they changed, in plain lines. The bundle then holds the repaired spec. */ repaired?: string[] }>;

/**
 * The card of a stored bundle. `previous` is the card it replaces (a republish): the pipeline keeps
 * what that card says the game is when it came from the creator's request, which a bundle no longer holds.
 */
export type BuildReference = (bundle: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard) => Promise<ReferenceCard>;

export const fakePipeline: PipelineImpl = { name: "fake", runIntake: fakeRunIntake, runPipeline: fakeRunPipeline, runPlan: fakeRunPlan, checkNotes: fakeCheckNotes, runRevision: fakeRunRevision, buildReference: fakeBuildReference, reverify: fakeReverify };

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
  const mod = realModule as Partial<{ runIntake: RunIntake; runPipeline: RunPipeline; runPlan: RunPlan; checkNotes: CheckNotes; runRevision: RunRevision; buildReference: BuildReference; reverify: Reverify }>;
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
      ...(typeof mod.reverify === "function" ? { reverify: mod.reverify } : {}),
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
