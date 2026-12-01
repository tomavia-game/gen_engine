/**
 * Resolve every slot a game needs straight from the library manifest, with no
 * model call. This is the pipeline's own offline resolver, so the harness sees
 * exactly the art a generated game would get when the matching model is skipped.
 */
import type { AssetManifest, BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { resolveAssetsOffline } from "@gen/pipeline/assets/offline";

export function resolveFromLibrary(manifest: AssetManifest, spec: GameSpec, _world: BuiltWorld, base: string): ResolvedAssets {
  return resolveAssetsOffline(spec, manifest, base);
}
