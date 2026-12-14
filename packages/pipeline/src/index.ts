/**
 * @gen/pipeline: prompt -> validated GameSpec, resolved assets and title card.
 * The host (server or CLI) supplies storage, progress and configuration
 * through PipelineHost; see @gen/spec/pipeline.
 */
import type { RunIntake, RunPipeline } from "@gen/spec";
import { intake } from "./stages/intake";
import { runPipeline as run } from "./run";

export const runIntake: RunIntake = (prompt, host) => intake(prompt, host);
export const runPipeline: RunPipeline = (input, host) => run(input, host);
export { runPlan, checkNotes } from "./plan";

export { runPipelineDetailed, PipelineError, DEFAULT_DEADLINE_MS, type RunDeps, type PipelineDebug } from "./run";
export { compile, type Authoring, type CompileResult } from "./compile/compile";
export { decompile } from "./compile/decompile";
export { renameProtected } from "./protected";
export { entitySlots, worldSlotNeeds } from "./assets/slots";
export { CostMeter } from "./providers/cost";
export { createModels, resolveRouting } from "./providers/router";
export type { Models } from "./providers/types";

import type { GameBundle, ReferenceCard } from "@gen/spec";
import { buildReferenceCard } from "./reference/card";
import { withEmbedding } from "./reference/embed";

/** The reference card of a stored bundle (a game published before cards existed): axes and keywords inferred from the spec. */
export async function buildReference(bundle: GameBundle, env: Record<string, string | undefined>): Promise<ReferenceCard> {
  return withEmbedding(buildReferenceCard({ bundle }), env);
}
export { buildReferenceCard, referenceCheck, buildPack, queryOf, similarity, closest, REFERENCE_TUNING } from "./reference/index";
