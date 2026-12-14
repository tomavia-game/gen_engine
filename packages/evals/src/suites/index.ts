import type { SuiteId } from "../record";
import type { Suite } from "../suite";

/**
 * Suites load lazily: each pulls in the product code it measures (the pipeline, the verifier, sharp),
 * and a run needs only one.
 */
const LOADERS: Record<SuiteId, () => Promise<{ suite: Suite }>> = {
  "image-gen": () => import("./image-gen/index"),
  vector: () => import("./vector/index"),
  match: () => import("./match/index"),
  elements: () => import("./elements/index"),
  games: () => import("./games/index"),
};

export async function loadSuite(id: string): Promise<Suite> {
  const load = LOADERS[id as SuiteId];
  if (!load) throw new Error(`unknown suite "${id}"; known: ${Object.keys(LOADERS).join(", ")}`);
  return (await load()).suite;
}

export async function loadAllSuites(): Promise<Suite[]> {
  return Promise.all((Object.keys(LOADERS) as SuiteId[]).map(loadSuite));
}
