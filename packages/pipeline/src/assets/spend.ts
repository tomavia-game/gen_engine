/**
 * Which slots get a custom sprite, in what order (issue #61; docs/PIPELINE.md, "The visual plan").
 *
 * A slot is a candidate when one image can stand for it (`genPriority` > 0: the hero, every boss, three
 * signature enemies) and its pick is poor, unresolved, or the WRONG KIND of thing (visuals/kind.ts: a scarecrow
 * hero drawn as a farm girl, a man in a white suit drawn as a golem), whatever its text score and whatever fit
 * the match model gave it: the model can turn an offline "poor" into "ok" (`matchEntities` writes its `fit`
 * over the offline flag), but it cannot clear a kind mismatch, because this check reads the picked asset itself.
 *
 * Order: how central first (the hero, the final boss, other bosses, signature enemies, as `genPriority` ranks
 * them), then how wrong (wrong kind and unresolved before poor). The caller spends the whole allowance down this
 * list, so a minor enemy never gets an image while the hero or the final boss has a wrong or poor pick, and no
 * image is left unused while a candidate remains.
 */
import type { Asset, AssetManifest, GameSpec } from "@gen/spec";
import type { SlotNeed } from "./slots";
import { kindContext, wrongKind } from "../visuals/kind";

type Fit = "good" | "ok" | "poor" | "wrong_kind" | "none";

export function spriteQueue(spec: GameSpec, needs: SlotNeed[], pickOf: (key: string) => { asset?: string; fit: Fit } | undefined, manifest: AssetManifest): SlotNeed[] {
  const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));
  const ctx = kindContext(spec);
  const wrongness = (n: SlotNeed): number => {
    const p = pickOf(n.key);
    if (!p || !p.asset || p.fit === "none") return 3;
    // The picker's verdict first (assets/kind.ts through resolve.ts: fit "wrong_kind"); the report's own checks
    // (setting, law, one look) only add to it.
    if (p.fit === "wrong_kind" || wrongKind(n, byId.get(p.asset), ctx)) return 2;
    return p.fit === "poor" ? 1 : 0;
  };
  return needs
    .filter((n) => n.genPriority > 0)
    .map((n) => ({ n, w: wrongness(n) }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.n.genPriority - a.n.genPriority || b.w - a.w || a.n.key.localeCompare(b.n.key))
    .map((x) => x.n);
}
