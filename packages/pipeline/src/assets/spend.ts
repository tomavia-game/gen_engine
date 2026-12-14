/**
 * Which slots get a custom sprite, in what order (issue #61; stream B; docs/PIPELINE.md, "The visual plan").
 *
 * The rule itself is in onscreen.ts and is the only one: the early pass (here, on the preview spec), the plan's
 * later pass (visuals/act.ts, on the final spec) and the report (visuals/base.ts) all read it. A slot is a
 * candidate when one image can stand for it (`ineligible`: not vehicles, projectiles, world pieces, portraits,
 * nor things seen too little) and the plan's classifier (visuals/base.ts `classifyPick`) says it needs art: its
 * pick is unresolved, poor, or the WRONG KIND of thing (visuals/kind.ts asks the picker's judge first: a scarecrow
 * hero drawn as a farm girl, a revolver drawn as a ray gun), whatever its text score and whatever fit the match
 * model gave it: the model can turn an offline "poor" into "ok", but it cannot clear a kind mismatch, because the
 * check reads the picked asset itself. The hero's pick is also poor when the title card refuses it as its
 * reference (`cardHeroMismatch`, #63): the card is then drawn from the look tags, and so is the hero's sprite.
 *
 * Order (onscreen.ts `spendOrder`): the hero and the bosses first; then wrong kind, poor, unresolved, each by how
 * much the thing is on screen. The caller spends the whole allowance down this list.
 */
import type { Asset, AssetManifest, GameSpec } from "@gen/spec";
import type { SlotNeed } from "./slots";
import { kindContext } from "../visuals/kind";
import { classifyPick, type Fit } from "../visuals/base";
import { ineligible, onScreen, spendOrder, type NeedsArt } from "./onscreen";

/** A queued slot: the need, the plan's class, and its on-screen score. */
export interface Queued {
  need: SlotNeed;
  how: NeedsArt;
  score: number;
}

/** The needs that want an image, in spending order, with their class (see the header). */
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

/** `spendQueue`'s needs only (the name the asset stage and older tests use). */
export function spriteQueue(spec: GameSpec, needs: SlotNeed[], pickOf: (key: string) => { asset?: string; fit: Fit } | undefined, manifest: AssetManifest): SlotNeed[] {
  return spendQueue(spec, needs, pickOf, manifest).map((q) => q.need);
}
