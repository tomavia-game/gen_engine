import { createVerify, DYNAMIC_STAGES, type TextFinder } from "@gen/verify";
import { findProtectedNames } from "@gen/design";
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";

export const textFinder: TextFinder = (text) => findProtectedNames(text).map((match) => ({ match }));

const verifySpec = createVerify({ static: { textFinder } });

export function playtestsAvailable(): boolean {
  return DYNAMIC_STAGES.length > 0;
}

export const humanStageOff = (env: Record<string, string | undefined> = process.env) => env.PIPELINE_HUMAN === "0";

export async function runVerify(spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> {
  if (humanStageOff() && !options.human?.off) return verifySpec(spec, { ...options, human: { ...options.human, off: true } });
  return verifySpec(spec, options);
}
