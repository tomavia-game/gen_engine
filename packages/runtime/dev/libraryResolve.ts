import type { AssetManifest, BuiltWorld, GameSpec, ResolvedAssets } from "@gen/spec";
import { referencedAssets, resolveAssetsOffline } from "@gen/pipeline/assets/offline";
import { resolveStateSlots } from "@gen/pipeline/assets/states";

export function resolveFromLibrary(manifest: AssetManifest, spec: GameSpec, _world: BuiltWorld, base: string, opts: { states?: boolean } = {}): ResolvedAssets {
  const out = resolveAssetsOffline(spec, manifest, base);
  if (!opts.states) return out;
  resolveStateSlots(spec, manifest, out.slots);
  return { ...out, assets: referencedAssets(manifest, out.slots) };
}
