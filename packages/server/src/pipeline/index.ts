/**
 * The one place @gen/server touches @gen/pipeline.
 *
 * The real pipeline exports `runIntake` and `runPipeline` (see
 * @gen/spec pipeline.ts). With PIPELINE=fake the fixture pipeline stands in;
 * PIPELINE=auto uses the real one when its exports are present (they are) and
 * PIPELINE=real fails loudly if they are missing.
 */
import * as realModule from "@gen/pipeline";
import type { RunIntake, RunPipeline } from "@gen/spec";
import type { Config } from "../config";
import { fakeRunIntake, fakeRunPipeline } from "./fake";

export interface PipelineImpl {
  name: "real" | "fake";
  runIntake: RunIntake;
  runPipeline: RunPipeline;
}

export const fakePipeline: PipelineImpl = { name: "fake", runIntake: fakeRunIntake, runPipeline: fakeRunPipeline };

function realPipeline(): PipelineImpl | null {
  // Read through a widened view: the module may not export these yet.
  const mod = realModule as Partial<{ runIntake: RunIntake; runPipeline: RunPipeline }>;
  if (typeof mod.runIntake === "function" && typeof mod.runPipeline === "function") {
    return { name: "real", runIntake: mod.runIntake, runPipeline: mod.runPipeline };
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
