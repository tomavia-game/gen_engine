/**
 * Art for a revised game: every slot the game already resolved keeps its art; only new
 * slots, and slots of things whose look the revision changed, are resolved anew.
 */
import type { GameBundle, GameSpec, ResolvedAssets } from "@gen/spec";
import { AssetJob } from "../assets/resolve";
import type { Run } from "../stages/context";

export interface RevisedArt {
  spec: GameSpec;
  resolved: ResolvedAssets;
  /** Slots whose art was chosen anew. */
  newSlots: number;
}

export async function reviseAssets(run: Run, before: GameBundle, spec: GameSpec): Promise<RevisedArt> {
  // Placeholder until keeping art lands (stream E, W2): resolves everything again.
  void before;
  const job = new AssetJob(run);
  void job.loadLibrary();
  job.startEarly(spec);
  const fin = await job.finish(spec);
  return { spec: fin.spec, resolved: fin.resolved, newSlots: Object.keys(fin.resolved.slots ?? {}).length };
}
