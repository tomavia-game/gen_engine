import * as realModule from "@gen/pipeline";
import type { CheckNotes, GameBundle, GameFingerprint, GameSpec, ReferenceCard, RunIntake, RunPipeline, RunPlan, RunRevision } from "@gen/spec";
import type { Config } from "../config";
import { fakeBuildReference, fakeReverify, fakeCheckNotes, fakeRunIntake, fakeRunPipeline, fakeRunPlan, fakeRunRevision } from "./fake";

export { variantSets } from "@gen/pipeline";

export interface PipelineImpl {
  name: "real" | "fake";
  runIntake: RunIntake;
  runPipeline: RunPipeline;
  runPlan: RunPlan;
  checkNotes: CheckNotes;
  runRevision?: RunRevision;
  buildReference?: BuildReference;
  reverify?: Reverify;
  fingerprint?: (spec: GameSpec) => GameFingerprint;
}

export type Reverify = (bundle: GameBundle, env: Record<string, string | undefined>, play?: { playData?(): Promise<{ lessons?: unknown; calibration?: unknown; index?: unknown } | null> }, opts?: { sim?: "current" }) => Promise<{ ok: boolean; simChanged?: string[]; bundle?: GameBundle; notes: string[]; conditions?: string[]; repairsNotKept?: boolean; codes?: string[]; repaired?: string[] }>;

export type BuildReference = (bundle: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard) => Promise<ReferenceCard>;

export const fakePipeline: PipelineImpl = { name: "fake", runIntake: fakeRunIntake, runPipeline: fakeRunPipeline, runPlan: fakeRunPlan, checkNotes: fakeCheckNotes, runRevision: fakeRunRevision, buildReference: fakeBuildReference, reverify: fakeReverify };

const noPlan: RunPlan = async () => {
  throw new Error("this pipeline has no plan phase");
};
const noRevision: RunRevision = async () => {
  throw new Error("this pipeline cannot revise games");
};
const ZERO = { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 };

function realPipeline(): PipelineImpl | null {
  const mod = realModule as Partial<{ runIntake: RunIntake; runPipeline: RunPipeline; runPlan: RunPlan; checkNotes: CheckNotes; runRevision: RunRevision; buildReference: BuildReference; reverify: Reverify; fingerprint: (spec: GameSpec) => GameFingerprint }>;
  if (typeof mod.runIntake === "function" && typeof mod.runPipeline === "function") {
    return {
      name: "real",
      runIntake: mod.runIntake,
      runPipeline: mod.runPipeline,
      runPlan: typeof mod.runPlan === "function" ? mod.runPlan : noPlan,
      checkNotes: typeof mod.checkNotes === "function" ? mod.checkNotes : async () => ({ ok: true, cost: ZERO }),
      runRevision: typeof mod.runRevision === "function" ? mod.runRevision : noRevision,
      ...(typeof mod.buildReference === "function" ? { buildReference: mod.buildReference } : {}),
      ...(typeof mod.reverify === "function" ? { reverify: mod.reverify } : {}),
      ...(typeof mod.fingerprint === "function" ? { fingerprint: mod.fingerprint } : {}),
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
