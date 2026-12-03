/**
 * The plan phase (docs/FLESHOUT.md, O1 and P1): write or revise the plan of a game
 * without building it, and check a creator's free text.
 *
 * Placeholder until the pipeline work package lands: the seam exists so the server can
 * be built against it. The fake pipeline in @gen/server has working stand-ins.
 */
import type { CheckNotes, RunPlan } from "@gen/spec";

export const runPlan: RunPlan = async () => {
  throw new Error("plan review is not built yet");
};

export const checkNotes: CheckNotes = async () => ({ ok: true, cost: { usd: 0, tokensIn: 0, tokensOut: 0, images: 0 } });
