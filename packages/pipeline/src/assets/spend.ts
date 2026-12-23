import type { Asset, AssetManifest, GameSpec } from "@gen/spec";
import type { SlotNeed } from "./slots";
import { kindContext } from "../visuals/kind";
import { classifyPick, type Fit } from "../visuals/base";
import { ineligible, onScreen, spendOrder, type NeedsArt } from "./onscreen";

export interface Queued {
  need: SlotNeed;
  how: NeedsArt;
  score: number;
}

export function spendQueue(spec: GameSpec, needs: SlotNeed[], pickOf: (key: string) => { asset?: string; fit: Fit } | undefined, manifest: AssetManifest): Queued[] {
  const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));
  const ctx = kindContext(spec);
  const slotAsset = (k: string) => pickOf(k)?.asset || undefined;
  const out: Queued[] = [];
  for (const n of needs) {
    if (ineligible(spec, n)) continue;
    const p = pickOf(n.key);
    const id = p?.asset || undefined;
    const c = classifyPick(spec, n, id, id ? byId.get(id) : undefined, { ctx, fit: p?.fit ?? "none", manifest, slotAsset });
    if (c.how === "wrong_kind" || c.how === "poor" || c.how === "none") out.push({ need: n, how: c.how, score: onScreen(spec, n.key) });
  }
  return out.sort((a, b) => spendOrder({ key: a.need.key, how: a.how, score: a.score }, { key: b.need.key, how: b.how, score: b.score }));
}

export function spriteQueue(spec: GameSpec, needs: SlotNeed[], pickOf: (key: string) => { asset?: string; fit: Fit } | undefined, manifest: AssetManifest): SlotNeed[] {
  return spendQueue(spec, needs, pickOf, manifest).map((q) => q.need);
}
