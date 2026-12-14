/**
 * The base-art part of the visual plan (docs/PIPELINE.md, "The visual plan"): for every entity slot the
 * asset stage resolved, how its art ended up, and why no image replaced it where one was wanted.
 *
 *   matched     a library asset the picker judged a fit, and of the right kind
 *   poor        a library asset the picker judged a poor fit (weak text match or missing role), kept
 *   wrong_kind  a library asset of another kind of thing than the spec says (kind.ts), whatever its score
 *   generated   a sprite made for this game (`gen:`)
 *   reused      a sprite made for a similar game (`ref:`, stream F)
 *   none        unresolved: the runtime draws a placeholder
 *
 * The fits come from the asset stage's own picks (`AssetJob.planView`), so the report says what really
 * happened; with no job (a stored bundle, a fixture) they are recomputed offline from the library exactly as
 * the offline picker scores them.
 */
import type { Asset, AssetManifest, GameSpec, ResolvedAssets, VisualBaseCoverage, VisualBaseHow, VisualBaseItem } from "@gen/spec";
import type { SlotNeed } from "../assets/slots";
import { openNeeds } from "../assets/open";
import { POOR_TEXT_SCORE, entityNeeds, rank } from "../assets/offline";
import { kindContext, wrongKind } from "./kind";

/** As the asset job left the pick (resolve.ts `PickFit`): `wrong_kind` is the picker's own verdict. */
export type Fit = "good" | "ok" | "poor" | "wrong_kind" | "none";

/** The entity slots whose base art the plan reports: the cast, enemies, items, weapons, projectiles, vehicles, people and animals. */
export function baseNeeds(spec: GameSpec): SlotNeed[] {
  // The same refined entity needs the asset job matches (offline.ts `entityNeeds`), so the plan reports the picks the job makes.
  const entity = entityNeeds(spec);
  const keys = new Set(entity.map((n) => n.key));
  const open = openNeeds(spec).filter((n) => !n.world && !keys.has(n.key) && !n.key.startsWith("vehicle:_wreck_"));
  return [...entity, ...open].filter((n) => !n.world && !n.sameAs);
}

/** The thing's own name, which the object check reads before its look words. */
function nameOf(spec: GameSpec, key: string): string {
  const [head, id] = key.split(":");
  if (head === "item") return spec.items.find((i) => i.id === id)?.name ?? "";
  if (head === "weapon") return spec.weapons.find((w) => w.id === id)?.name ?? "";
  return "";
}

/**
 * How prominent a slot is, for ordering the report and spending images: the hero, the starting vehicle,
 * the final boss, the other bosses, named characters, signature enemies, then the rest.
 */
export function prominence(spec: GameSpec, n: SlotNeed): number {
  if (n.key === "player") return 100;
  if (spec.open?.startVehicle && n.key === `vehicle:${spec.open.startVehicle}`) return 95;
  if (n.genPriority > 0) return n.genPriority;
  const head = n.key.split(":")[0];
  return head === "npc" ? 45 : head === "vehicle" ? 35 : head === "creature" ? 30 : head === "ped" ? 25 : head === "enemy" ? 20 : head === "weapon" ? 15 : head === "item" ? 10 : 5;
}

/** Kinds a single generated image can stand for: not vehicles (a directional sheet of five views and a top view) and not textures. */
export const generatable = (n: SlotNeed): boolean => !["vehicle", "texture", "cap", "backdrop"].includes(n.kind);

/** The offline picker's poor flag for an asset already chosen (for bundles with no job to ask). */
function offlinePoor(manifest: AssetManifest, n: SlotNeed, id: string): boolean {
  const c = rank(manifest, n, Number.MAX_SAFE_INTEGER).find((x) => x.asset.id === id);
  if (!c) return true;
  return c.text < POOR_TEXT_SCORE || (!!n.prefer[0] && !c.asset.roles.includes(n.prefer[0]) && n.kind !== "item");
}

export interface BaseInput {
  /** Fits as the asset stage left them; absent: recomputed offline. */
  fits?: ReadonlyMap<string, Fit>;
  /** Why the job made no image where one was wanted ("image cap reached", "behind schedule", "images off"). */
  noImageWhy?: string;
  /** Keys whose image call failed or was refused. */
  failed?: ReadonlySet<string>;
}

export interface BaseResult extends VisualBaseCoverage {
  /** Every slot with its class, prominence first (the report keeps only the non-fits). */
  all: (VisualBaseItem & { need: SlotNeed; prominence: number })[];
}

/** The base coverage of a game's resolved assets. */
export function baseCoverage(spec: GameSpec, resolved: ResolvedAssets, manifest: AssetManifest, input: BaseInput = {}): BaseResult {
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const assetOf = (id: string): Asset | undefined => resolved.assets[id] ?? byId.get(id);
  const ctx = kindContext(spec);
  const slotAsset = (k: string) => resolved.slots[k]?.asset || undefined;
  const all: BaseResult["all"] = [];
  for (const n of baseNeeds(spec)) {
    const id = slotAsset(n.key);
    const base = { slot: n.key, look: n.text.slice(0, 120), need: n, prominence: prominence(spec, n) };
    if (!id) {
      all.push({ ...base, how: "none", why: whyNoImage(n, input) });
      continue;
    }
    if (id.startsWith("gen:")) {
      all.push({ ...base, how: "generated", asset: id });
      continue;
    }
    if (id.startsWith("ref:")) {
      all.push({ ...base, how: "reused", asset: id });
      continue;
    }
    const a = assetOf(id);
    // The picker's verdict on the job's pick comes first; the report's own check (which asks the same judge) covers
    // stored bundles, which have no job, and adds the setting, the law and one look.
    const wrong = wrongKind(n, a, ctx, nameOf(spec, n.key), slotAsset) ?? (input.fits?.get(n.key) === "wrong_kind" ? "the picker found no asset of the kind the look names" : undefined);
    if (wrong) {
      all.push({ ...base, how: "wrong_kind", asset: id, why: `${wrong}; ${whyNoImage(n, input, true)}` });
      continue;
    }
    const fit = input.fits?.get(n.key);
    const poor = fit ? fit === "poor" || fit === "none" : offlinePoor(manifest, n, id);
    all.push(poor ? { ...base, how: "poor", asset: id, why: whyNoImage(n, input) } : { ...base, how: "matched", asset: id });
  }
  all.sort((a, b) => b.prominence - a.prominence || a.slot.localeCompare(b.slot));
  const count = (h: VisualBaseHow) => all.filter((x) => x.how === h).length;
  const items = all.filter((x) => x.how === "poor" || x.how === "wrong_kind" || x.how === "none").slice(0, 40)
    .map(({ slot, how, look, asset, why }) => ({ slot, how, look, ...(asset ? { asset } : {}), ...(why ? { why } : {}) }));
  return { matched: count("matched"), poor: count("poor"), wrong_kind: count("wrong_kind"), generated: count("generated"), reused: count("reused"), none: count("none"), items, all };
}

/** Why no image replaced a slot that fits badly. */
function whyNoImage(n: SlotNeed, input: BaseInput, rated = false): string {
  if (!generatable(n)) return "never generated for this kind (a vehicle needs a sheet of five directional views)";
  if (input.failed?.has(n.key)) return "its image failed or was refused";
  // Since issue #61 the early pass also generates for wrong-kind picks; a stored bundle made before that kept them.
  if (rated && n.genPriority > 0 && !input.noImageWhy) return "the picker rated it a fit, so no image was asked for (a bundle made before issue #61)";
  if (n.genPriority <= 0) return "never generated at this priority (only the hero, bosses and three signature enemies are)";
  return input.noImageWhy ?? "no image left in the game's allowance";
}
