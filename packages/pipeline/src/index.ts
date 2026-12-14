/**
 * @gen/pipeline: prompt -> validated GameSpec, resolved assets and title card.
 * The host (server or CLI) supplies storage, progress and configuration
 * through PipelineHost; see @gen/spec/pipeline.
 */
import type { RunIntake, RunPipeline, RunRevision } from "@gen/spec";
import { intake } from "./stages/intake";
import { runPipeline as run } from "./run";
import { runRevision as revise } from "./revise/run";

export const runIntake: RunIntake = (prompt, host) => intake(prompt, host);
export const runPipeline: RunPipeline = (input, host) => run(input, host);
export const runRevision: RunRevision = (input, host) => revise(input, host);
export { runRevisionDetailed, type RevisionDeps, type RevisionDebug } from "./revise/run";
export { applyBalanceOps, type BalanceOp } from "./revise/balance";
export { runPlan, checkNotes } from "./plan";

export { runPipelineDetailed, PipelineError, DEFAULT_DEADLINE_MS, type RunDeps, type PipelineDebug } from "./run";
export { compile, type Authoring, type CompileResult } from "./compile/compile";
export { decompile } from "./compile/decompile";
export { renameProtected } from "./protected";
export { entitySlots, worldSlotNeeds } from "./assets/slots";
export { CostMeter } from "./providers/cost";
export { createModels, resolveRouting } from "./providers/router";
export type { Models } from "./providers/types";
