/**
 * The pipeline host for a whole game outside the server, as the smoke script builds it
 * (packages/pipeline/scripts/smoke.ts; not imported, because scripts run on import): the
 * library manifest from the repository, generated assets into a scratch folder, no screenshots
 * (the visual check is skipped), progress dropped.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AssetManifest, PipelineHost } from "@gen/spec";

/** Not a real CDN: bundles are measured, never served, so their library URLs only need a stable base. */
export const LIBRARY_BASE = "https://library.invalid/lib";

let manifest: Promise<AssetManifest> | undefined;

export function loadManifest(repo: string): Promise<AssetManifest> {
  return (manifest ??= readFile(path.join(repo, "library/manifest.json"), "utf8").then((t) => JSON.parse(t) as AssetManifest));
}

export function makeHost(env: Record<string, string | undefined>, repo: string, assetsDir: string): PipelineHost {
  return {
    env,
    cdnBase: LIBRARY_BASE,
    loadLibrary: () => loadManifest(repo),
    putAsset: async (_game, name, bytes) => {
      await writeFile(path.join(assetsDir, path.basename(name)), bytes);
      return `assets/${path.basename(name)}`;
    },
    progress: async () => {},
    requestShots: async () => null,
  };
}

/** Design-sheet answers keyed by what they decide become answers keyed by the intake's question ids (as smoke does). */
export function answersById(state: unknown, byTarget: Record<string, string>): Record<string, string> {
  const axis = (state as { questionAxis?: Record<string, string> } | null)?.questionAxis ?? {};
  const out: Record<string, string> = {};
  for (const [qid, target] of Object.entries(axis)) if (byTarget[target] !== undefined) out[qid] = byTarget[target]!;
  return out;
}
