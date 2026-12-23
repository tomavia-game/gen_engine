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
export { applyBalanceOps, biasBalance, carriedBias, type BalanceOp, type BossBias } from "./revise/balance";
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
export async function buildReference(bundle: GameBundle, env: Record<string, string | undefined>, previous?: ReferenceCard): Promise<ReferenceCard> {
  const card = buildReferenceCard({ bundle, ...(previous ? { previous } : {}) });
  // A kept `what` keeps its embedding: no call is made for it.
  return card.what.embedding ? card : withEmbedding(card, env);
}
export { buildReferenceCard, referenceCheck, buildPack, queryOf, similarity, closest, REFERENCE_TUNING } from "./reference/index";
export { rebalanceBundle, reverify, atCurrentSim, SIM_CHANGES, type ReverifyOptions, RebalanceError, BIAS_PREFIX, type ReverifyResult, sameBalance, sameHuman, type RebalanceOptions, type RebalanceResult, type RebalanceCode } from "./rebalance";
export { verifyKeeping } from "./keep";
export { mendDecidingChoices } from "./compile/deciding";
export { mendFinalFate } from "./compile/fates";
