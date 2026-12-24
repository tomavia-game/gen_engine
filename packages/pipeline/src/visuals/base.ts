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
import type { Asset, AssetManifest, GameSpec, ResolvedAssets, VisualBaseCoverage, VisualBaseHow, VisualBaseItem, VisualBaseOutcome } from "@gen/spec";
import { landmarkNeeds, type SlotNeed } from "../assets/slots";
import { itemMismatch } from "../assets/items";
import { unnamedSight } from "../assets/kind";
import { openNeeds } from "../assets/open";
import { POOR_TEXT_SCORE, entityNeeds, rank } from "../assets/offline";
import { kindContext, wrongKind, type KindContext } from "./kind";
import { ineligible, ineligibleKind, onScreen } from "../assets/onscreen";
import { cardHeroMismatch } from "../assets/cardhero";
import { slotName } from "./names";
import { tradeMismatch } from "./trade";
import type { JudgeSkip } from "./judge";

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
 * How prominent a slot is, for ordering the report and spending images: how much the thing is on screen, by the
 * one rule in assets/onscreen.ts (the hero, the start vehicle, the bosses, the held weapon, the currency...).
 */
export function prominence(spec: GameSpec, n: SlotNeed): number {
  return onScreen(spec, n.key);
}

/** Kinds a single generated image can stand for (assets/onscreen.ts `ineligibleKind`): not vehicles, projectiles, world pieces or portraits. */
export const generatable = (n: SlotNeed): boolean => !ineligibleKind(n);

/** The offline picker's poor flag for an asset already chosen (for bundles with no job to ask). */
function offlinePoor(manifest: AssetManifest, n: SlotNeed, id: string): boolean {
  const c = rank(manifest, n, Number.MAX_SAFE_INTEGER).find((x) => x.asset.id === id);
  if (!c) return true;
  return c.text < POOR_TEXT_SCORE || (!!n.prefer[0] && !c.asset.roles.includes(n.prefer[0]) && n.kind !== "item");
}

/** What the asset job did about one slot that wanted an image (AssetJob's record, `planView().outcomes`). */
export interface SpriteOutcome {
  outcome: VisualBaseOutcome | "generated";
  /** In plain words; for `rejected`, the check's or the judge's own words. */
  why: string;
  /** With `generated`: whether the judge of kind passed the image or could not run (then the mechanical checks alone held it). */
  judged?: "passed" | "not_judged";
  /** With `not_judged`: why the judge could not run, by class (visuals/judge.ts `JudgeSkip`). */
  cause?: JudgeSkip;
}

export interface BaseInput {
  /** Fits as the asset stage left them; absent: recomputed offline. */
  fits?: ReadonlyMap<string, Fit>;
  /** Why the job made no image where one was wanted and its record says nothing of the slot ("images off", "behind schedule"). */
  noImageWhy?: string;
  /** The outcome that goes with `noImageWhy`; inferred from its words when absent. */
  noImageOutcome?: VisualBaseOutcome;
  /** Keys whose image call failed or was refused. */
  failed?: ReadonlySet<string>;
  /** The asset job's record of each slot it queued for an image. */
  outcomes?: ReadonlyMap<string, SpriteOutcome>;
}

export interface BaseResult extends VisualBaseCoverage {
  /** Every slot with its class, prominence first (the report keeps only the non-fits). */
  all: (VisualBaseItem & { need: SlotNeed; prominence: number })[];
}

/**
 * The plan's class of one slot's pick, the classifier the sprite queue (assets/spend.ts) and the report share.
 * `wrong` is the judge of kind's reason (visuals/kind.ts asks the picker first), `trade` a person of another trade
 * than the look asks (trade.ts), `cardHero` the title card's refusal of the hero's pick (#63: the game's hero would
 * differ from the card).
 */
export function classifyPick(spec: GameSpec, n: SlotNeed, id: string | undefined, a: Asset | undefined, o: { ctx: KindContext; fit?: Fit; manifest: AssetManifest; slotAsset?: (k: string) => string | undefined }):
  { how: VisualBaseHow; wrong?: string; cardHero?: string; trade?: string } {
  if (!id) return { how: "none" };
  if (id.startsWith("gen:")) return { how: "generated" };
  if (id.startsWith("ref:")) return { how: "reused" };
  // The picker's verdict on the job's pick comes first; the report's own check (which asks the same judge) covers
  // stored bundles, which have no job, and adds the setting, the law and one look.
  const wrong = wrongKind(n, a, o.ctx, nameOf(spec, n.key), o.slotAsset) ?? (a ? itemMismatch(n, a) : undefined) ?? (o.fit === "wrong_kind" ? "the picker found no asset of the kind the look names" : undefined);
  if (wrong) return { how: "wrong_kind", wrong };
  const poor = o.fit ? o.fit === "poor" || o.fit === "none" : offlinePoor(o.manifest, n, id);
  if (poor) return { how: "poor" };
  // A person of another trade than the look asks (trade.ts): a fit, not a kind, so poor.
  const trade = tradeMismatch(n.key, n.text, a);
  if (trade) return { how: "poor", trade };
  const cardHero = n.key === "player" && a ? cardHeroMismatch(n.text, a) : undefined;
  return cardHero ? { how: "poor", cardHero } : { how: "matched" };
}

/** The base coverage of a game's resolved assets. */
export function baseCoverage(spec: GameSpec, resolved: ResolvedAssets, manifest: AssetManifest, input: BaseInput = {}): BaseResult {
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const assetOf = (id: string): Asset | undefined => resolved.assets[id] ?? byId.get(id);
  const ctx = kindContext(spec);
  const slotAsset = (k: string) => resolved.slots[k]?.asset || undefined;
  const all: BaseResult["all"] = [];
  let passed = 0, notJudged = 0;
  for (const n of baseNeeds(spec)) {
    const id = slotAsset(n.key);
    const name = slotName(spec, n.key);
    const base = { slot: n.key, look: n.text.slice(0, 120), ...(name ? { name } : {}), need: n, prominence: prominence(spec, n) };
    const c = classifyPick(spec, n, id, id ? assetOf(id) : undefined, { ctx, fit: input.fits?.get(n.key), manifest, slotAsset });
    if (c.how === "generated") {
      const j = input.outcomes?.get(n.key)?.judged;
      if (j === "passed") passed++;
      else if (j === "not_judged") notJudged++;
    }
    if (c.how === "generated" || c.how === "reused" || c.how === "matched") {
      const j = c.how === "generated" ? input.outcomes?.get(n.key)?.judged : undefined;
      all.push({ ...base, how: c.how, ...(id ? { asset: id } : {}), ...(j ? { checked: j === "passed" } : {}) });
      continue;
    }
    const w = whyNoImage(spec, n, input);
    const what = c.wrong ?? c.trade ?? (c.cardHero ? `the title card refuses it as the hero (${c.cardHero})` : undefined);
    all.push({ ...base, how: c.how, ...(id ? { asset: id } : {}), why: what ? `${what}; ${w.why}` : w.why, outcome: w.outcome });
  }
  for (const n of landmarkNeeds(spec)) {
    const id = slotAsset(n.key);
    const a = id ? assetOf(id) : undefined;
    const wrong = a && unnamedSight(n, a);
    if (!wrong) continue;
    const name = slotName(spec, n.key);
    const w = whyNoImage(spec, n, input);
    all.push({ slot: n.key, look: n.text.slice(0, 120), ...(name ? { name } : {}), need: n, prominence: prominence(spec, n), how: "poor", asset: id!, why: `${wrong}; ${w.why}`, outcome: w.outcome });
  }
  all.sort((a, b) => b.prominence - a.prominence || a.slot.localeCompare(b.slot));
  const count = (h: VisualBaseHow) => all.filter((x) => x.how === h).length;
  const row = ({ slot, how, look, asset, why, outcome, name, checked }: BaseResult["all"][number]): VisualBaseItem =>
    ({ slot, how, look, ...(asset ? { asset } : {}), ...(why ? { why } : {}), ...(outcome ? { outcome } : {}), ...(name ? { name } : {}), ...(checked !== undefined ? { checked } : {}) });
  const items = all.filter((x) => x.how === "poor" || x.how === "wrong_kind" || x.how === "none").slice(0, 40).map(row);
  const made = all.filter((x) => x.how === "generated").slice(0, 10).map(row);
  const rejected = all.filter((x) => x.outcome === "rejected").length;
  return {
    matched: count("matched"), poor: count("poor"), wrong_kind: count("wrong_kind"), generated: count("generated"), reused: count("reused"), none: count("none"), items,
    ...(input.outcomes ? { judged: { passed, notJudged, rejected } } : {}), made, all,
  };
}

/** What `noImageWhy`'s words say happened, for callers that give only the words. */
const outcomeOfWords = (why: string): VisualBaseOutcome =>
  /switched off|images are off/.test(why) ? "images_off" : /schedule|deadline/.test(why) ? "deadline" : /spend cap|dollar/.test(why) && !/count/.test(why) ? "dollar_cap" : /allowance|cap/.test(why) ? "allowance" : "not_asked";

/** Why no image replaced a slot that needs one, with the one outcome the record gives it. */
function whyNoImage(spec: GameSpec, n: SlotNeed, input: BaseInput): { outcome: VisualBaseOutcome; why: string } {
  const never = ineligible(spec, n);
  if (never) return { outcome: "not_eligible", why: `never generated: ${never}` };
  const rec = input.outcomes?.get(n.key);
  if (rec && rec.outcome !== "generated") return { outcome: rec.outcome, why: rec.why };
  if (input.failed?.has(n.key)) return { outcome: "failed", why: "its image failed or was refused" };
  if (input.noImageWhy) return { outcome: input.noImageOutcome ?? outcomeOfWords(input.noImageWhy), why: input.noImageWhy };
  // A stored bundle, or a job that kept no record: nothing says an image was asked for.
  return { outcome: "not_asked", why: "no image was asked for (the bundle carries no record of the job's images)" };
}
