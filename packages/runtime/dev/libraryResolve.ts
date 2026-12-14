/**
 * Resolve every slot a game needs straight from the library manifest, with no
 * model call. This is the pipeline's own offline resolver, so the harness sees
 * exactly the art a generated game would get when the matching model is skipped.
 */
import type { AssetManifest, BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { referencedAssets, resolveAssetsOffline } from "@gen/pipeline/assets/offline";
import { resolveStateSlots } from "@gen/pipeline/assets/states";

/**
 * `states`: also resolve the state-visual slots (directional class wrecks, `fx:explosion`,
 * `fx:debris_metal`, `fx:scorch`) as the asset stage's last step does for a generated game.
 */
export function resolveFromLibrary(manifest: AssetManifest, spec: GameSpec, _world: BuiltWorld, base: string, opts: { states?: boolean } = {}): ResolvedAssets {
  const out = resolveAssetsOffline(spec, manifest, base);
  if (!opts.states) return out;
  resolveStateSlots(spec, manifest, out.slots);
  return { ...out, assets: referencedAssets(manifest, out.slots) };
}
