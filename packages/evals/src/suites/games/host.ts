import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { AssetManifest, PipelineHost } from "@gen/spec";
import { refsHost } from "./refs";

export const LIBRARY_BASE = "https://library.invalid/lib";

let manifest: Promise<AssetManifest> | undefined;

export function loadManifest(repo: string): Promise<AssetManifest> {
  return (manifest ??= readFile(path.join(repo, "library/manifest.json"), "utf8").then((t) => JSON.parse(t) as AssetManifest));
}

export function makeHost(env: Record<string, string | undefined>, repo: string, assetsDir: string, refStats?: { offered: number }): PipelineHost {
  const refs = refsHost(env, refStats);
  return {
    ...refs,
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

export function answersById(state: unknown, byTarget: Record<string, string>): Record<string, string> {
  const axis = (state as { questionAxis?: Record<string, string> } | null)?.questionAxis ?? {};
  const out: Record<string, string> = {};
  for (const [qid, target] of Object.entries(axis)) if (byTarget[target] !== undefined) out[qid] = byTarget[target]!;
  return out;
}
