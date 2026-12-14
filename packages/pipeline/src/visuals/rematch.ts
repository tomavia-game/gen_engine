/**
 * A rematch asked for by the visual check (stages/visual.ts), judged before it is made.
 *
 * The visual check looks at screenshots and may ask for another picture for a slot. The old code rotated the
 * slot to its first alternate whatever that was, and did not write the new asset into the spec: on the live
 * build a librarian hero became a chef that way (round B, The Drowned Archive: slot `player` held chr_chef with
 * the librarian last among its alternates, while spec.player.look.asset still named the librarian).
 *
 * For a slot the plan classes (visuals/base.ts `baseNeeds`: the cast, enemies, items, weapons, people, animals)
 * the swap goes to the alternate the plan's own classifier rates best, if that is at least as well as the present
 * pick, and never to one it calls the wrong kind. No such alternate, no swap: the screenshot's doubt does not outrank the
 * judge of kind. World slots (props, terrain), which the plan does not class, rotate as before.
 * After a swap the spec's look refs follow the slots, and every slot that follows the swapped one (a character's
 * portrait, `sameAs`) moves with it. A cast slot (the hero, a named character) never takes an alternate another
 * character already shows (resolve.ts `castAssets`, the rule the resolve uses).
 */
import type { Asset, AssetManifest, GameBundle, VisualBaseHow } from "@gen/spec";
import { AssetJob, applyToSpec, castAssets } from "../assets/resolve";
import { entitySlots } from "../assets/slots";
import { isCastSlot } from "../assets/figure";
import { baseNeeds, classifyPick } from "./base";
import { kindContext } from "./kind";

const RATE: Record<VisualBaseHow, number> = { matched: 3, generated: 3, reused: 3, poor: 2, wrong_kind: 1, none: 0 };

export interface Rematch {
  swapped: boolean;
  /** Why no swap was made, when one was asked for and alternates existed. */
  refused?: string;
}

export function judgedRematch(bundle: GameBundle, key: string, library?: AssetManifest): Rematch {
  const slot = bundle.assets.slots[key];
  if (!slot?.alts?.length) return { swapped: false };
  const need = baseNeeds(bundle.spec).find((n) => n.key === key);
  if (!need) return { swapped: AssetJob.rematch(bundle.assets, key) };
  // The library when the host has it; else what the bundle itself carries (it holds its picks and their alternates).
  const manifest: AssetManifest = library?.assets?.length ? library : ({ assets: Object.values(bundle.assets.assets ?? {}) } as AssetManifest);
  const byId = new Map<string, Asset>(manifest.assets.map((a) => [a.id, a]));
  for (const a of Object.values(bundle.assets.assets ?? {})) if (!byId.has(a.id)) byId.set(a.id, a);
  const ctx = kindContext(bundle.spec);
  const slotAsset = (k: string) => bundle.assets.slots[k]?.asset;
  const rate = (id: string) => RATE[classifyPick(bundle.spec, need, id, byId.get(id), { ctx, manifest, slotAsset }).how];
  const floor = Math.max(rate(slot.asset), RATE.poor);
  const slots = entitySlots(bundle.spec);
  const others = isCastSlot(key) && need.kind === "character" ? castAssets(slots, slotAsset, key) : new Set<string>();
  // The best-rated alternate, the earliest among equals (the picker's own order).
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
