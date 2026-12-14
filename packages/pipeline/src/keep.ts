/**
 * Verify a revised game keeping the stored balance of everything the edit did not touch (stream G, "A revision
 * keeps what it did not touch" in docs/feedback/streams/g-difficulty.md). The revise stream calls this in place
 * of a plain full verification; it does not need to know verify's option.
 *
 * Every stored multiplier is the starting point: a key is kept while the game still passes with it, only what
 * fails is tuned (from the stored numbers), and the refs in `touched` are tuned afresh. The report then lists
 * `kept` and `retuned` (each with one plain sentence on why), which is what the creator is shown.
 *
 * The creator's `bias.*` keys (BIAS_PREFIX) are not verify's: they are left out here and the caller carries them
 * over, as rebalanceBundle does. `rebalanceBundle` does not use this: a re-balance is a deliberate re-tune.
 */
import type { GameSpec, VerifyOptions, VerifyReport } from "@gen/spec";
import { runVerify } from "./adapters/verify";
import { BIAS_PREFIX } from "./rebalance";

export async function verifyKeeping(
  spec: GameSpec, storedBalance: Record<string, number> | undefined, touchedRefs: Iterable<string>, options: VerifyOptions = {},
): Promise<{ spec: GameSpec; report: VerifyReport }> {
  const balance = Object.fromEntries(Object.entries(storedBalance ?? {}).filter(([k]) => !k.startsWith(BIAS_PREFIX)));
  return runVerify(spec, { ...options, keep: { balance, touched: [...new Set(touchedRefs)] } });
}
