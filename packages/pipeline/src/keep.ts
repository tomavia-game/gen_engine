import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { runVerify } from "./adapters/verify";
import { BIAS_PREFIX } from "./rebalance";

export async function verifyKeeping(
  spec: GameSpec, storedBalance: Record<string, number> | undefined, touchedRefs: Iterable<string>, options: VerifyOptions = {},
): Promise<{ spec: GameSpec; report: VerifyReport }> {
  const balance = Object.fromEntries(Object.entries(storedBalance ?? {}).filter(([k]) => !k.startsWith(BIAS_PREFIX)));
  return runVerify(spec, { ...options, keep: { balance, touched: [...new Set(touchedRefs)] } });
}
