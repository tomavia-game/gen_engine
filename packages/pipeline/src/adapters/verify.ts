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

export async function runVerify(spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> {
  return verifySpec(spec, options);
}
