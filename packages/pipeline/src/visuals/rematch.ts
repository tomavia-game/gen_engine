import type { Asset, AssetManifest, GameBundle, VisualBaseHow } from "@gen/spec";
import { AssetJob, applyToSpec, castAssets } from "../assets/resolve";
import { entitySlots } from "../assets/slots";
import { isCastSlot } from "../assets/figure";
import { baseNeeds, classifyPick } from "./base";
import { kindContext } from "./kind";

const RATE: Record<VisualBaseHow, number> = { matched: 3, generated: 3, reused: 3, poor: 2, wrong_kind: 1, none: 0 };

export interface Rematch {
  swapped: boolean;
  refused?: string;
}

export function judgedRematch(bundle: GameBundle, key: string, library?: AssetManifest): Rematch {
  const slot = bundle.assets.slots[key];
  if (!slot?.alts?.length) return { swapped: false };
  const need = baseNeeds(bundle.spec).find((n) => n.key === key);
  if (!need) return { swapped: AssetJob.rematch(bundle.assets, key) };
  const manifest: AssetManifest = library?.assets?.length ? library : ({ assets: Object.values(bundle.assets.assets ?? {}) } as AssetManifest);
  const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));
  for (const a of Object.values(bundle.assets.assets ?? {})) if (!byId.has(a.id)) byId.set(a.id, a);
  const ctx = kindContext(bundle.spec);
  const slotAsset = (k: string) => bundle.assets.slots[k]?.asset;
  const rate = (id: string) => RATE[classifyPick(bundle.spec, need, id, byId.get(id), { ctx, manifest, slotAsset }).how];
  const floor = Math.max(rate(slot.asset), RATE.poor);
  const slots = entitySlots(bundle.spec);
  const others = isCastSlot(key) && need.kind === "character" ? castAssets(slots, slotAsset, key) : new Set<string>();
  let i = -1, best = floor - 1;
  slot.alts.forEach((id, j) => {
    const r = byId.has(id) && !others.has(id) ? rate(id) : -1;
    if (r >= floor && r > best) (best = r), (i = j);
  });
  if (i < 0) return { swapped: false, refused: `no alternate for ${key} fits as well as ${slot.asset}` };
  const next = slot.alts[i]!;
  bundle.assets.slots[key] = { ...slot, asset: next, alts: [...slot.alts.filter((_, j) => j !== i), slot.asset] };
  for (const p of slots) if (p.sameAs === key && bundle.assets.slots[p.key]) bundle.assets.slots[p.key] = { ...bundle.assets.slots[p.key]!, asset: next };
  bundle.spec = applyToSpec(bundle.spec, bundle.assets);
  return { swapped: true };
}
