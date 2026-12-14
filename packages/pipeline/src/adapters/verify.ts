/**
 * Verification through @gen/verify, with the protected-names finder from
 * @gen/design plugged into its text check. The dynamic stages (playtest,
 * inject, balance) are registered in @gen/verify's DYNAMIC_STAGES; with none
 * registered, reports carry no playtests and `ok` reflects static checks only.
 */
import { createVerify, DYNAMIC_STAGES, type TextFinder } from "@gen/verify";
import { findProtectedNames } from "@gen/design";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";

export const textFinder: TextFinder = (text) => findProtectedNames(text).map((match) => ({ match }));

const verifySpec = createVerify({ static: { textFinder } });

/** True once @gen/verify has dynamic (playtest) stages registered; they need more of the time budget. */
export function playtestsAvailable(): boolean {
  return DYNAMIC_STAGES.length > 0;
}

/**
 * `PIPELINE_HUMAN=0` switches the human stage off (verify then balances bosses with the mid-skill
 * bot, as before the stage existed): the operational switch if the stage misbehaves in production,
 * and what `scripts/replay.ts` uses to compare before and after.
 */
export const humanStageOff = (env: Record<string, string | undefined> = process.env) => env.PIPELINE_HUMAN === "0";

export async function runVerify(spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> {
  if (humanStageOff() && !options.human?.off) return verifySpec(spec, { ...options, human: { ...options.human, off: true } });
  return verifySpec(spec, options);
}
