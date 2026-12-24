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

export type Fit = "good" | "ok" | "poor" | "wrong_kind" | "none";

export function baseNeeds(spec: GameSpec): SlotNeed[] {
  const entity = entityNeeds(spec);
  const keys = new Set(entity.map((n) => n.key));
  const open = openNeeds(spec).filter((n) => !n.world && !keys.has(n.key) && !n.key.startsWith("vehicle:_wreck_"));
  return [...entity, ...open].filter((n) => !n.world && !n.sameAs);
}

function nameOf(spec: GameSpec, key: string): string {
  const [head, id] = key.split(":");
  if (head === "item") return spec.items.find((i) => i.id === id)?.name ?? "";
  if (head === "weapon") return spec.weapons.find((w) => w.id === id)?.name ?? "";
  return "";
}

export function prominence(spec: GameSpec, n: SlotNeed): number {
  return onScreen(spec, n.key);
}

export const generatable = (n: SlotNeed): boolean => !ineligibleKind(n);

function offlinePoor(manifest: AssetManifest, n: SlotNeed, id: string): boolean {
  const c = rank(manifest, n, Number.MAX_SAFE_INTEGER).find((x) => x.asset.id === id);
  if (!c) return true;
  return c.text < POOR_TEXT_SCORE || (!!n.prefer[0] && !c.asset.roles.includes(n.prefer[0]) && n.kind !== "item");
}

export interface SpriteOutcome {
  outcome: VisualBaseOutcome | "generated";
  why: string;
  judged?: "passed" | "not_judged";
  cause?: JudgeSkip;
}

export interface BaseInput {
  fits?: ReadonlyMap<string, Fit>;
  noImageWhy?: string;
  noImageOutcome?: VisualBaseOutcome;
  failed?: ReadonlySet<string>;
  outcomes?: ReadonlyMap<string, SpriteOutcome>;
}

export interface BaseResult extends VisualBaseCoverage {
  all: (VisualBaseItem & { need: SlotNeed; prominence: number })[];
}

export function classifyPick(spec: GameSpec, n: SlotNeed, id: string | undefined, a: Asset | undefined, o: { ctx: KindContext; fit?: Fit; manifest: AssetManifest; slotAsset?: (k: string) => string | undefined }):
  { how: VisualBaseHow; wrong?: string; cardHero?: string; trade?: string } {
  if (!id) return { how: "none" };
  if (id.startsWith("gen:")) return { how: "generated" };
  if (id.startsWith("ref:")) return { how: "reused" };
  const wrong = wrongKind(n, a, o.ctx, nameOf(spec, n.key), o.slotAsset) ?? (a ? itemMismatch(n, a) : undefined) ?? (o.fit === "wrong_kind" ? "the picker found no asset of the kind the look names" : undefined);
  if (wrong) return { how: "wrong_kind", wrong };
  const poor = o.fit ? o.fit === "poor" || o.fit === "none" : offlinePoor(o.manifest, n, id);
  if (poor) return { how: "poor" };
  const trade = tradeMismatch(n.key, n.text, a);
  if (trade) return { how: "poor", trade };
  const cardHero = n.key === "player" && a ? cardHeroMismatch(n.text, a) : undefined;
  return cardHero ? { how: "poor", cardHero } : { how: "matched" };
}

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

const outcomeOfWords = (why: string): VisualBaseOutcome =>
  /switched off|images are off/.test(why) ? "images_off" : /schedule|deadline/.test(why) ? "deadline" : /spend cap|dollar/.test(why) && !/count/.test(why) ? "dollar_cap" : /allowance|cap/.test(why) ? "allowance" : "not_asked";

function whyNoImage(spec: GameSpec, n: SlotNeed, input: BaseInput): { outcome: VisualBaseOutcome; why: string } {
  const never = ineligible(spec, n);
  if (never) return { outcome: "not_eligible", why: `never generated: ${never}` };
  const rec = input.outcomes?.get(n.key);
  if (rec && rec.outcome !== "generated") return { outcome: rec.outcome, why: rec.why };
  if (input.failed?.has(n.key)) return { outcome: "failed", why: "its image failed or was refused" };
  if (input.noImageWhy) return { outcome: input.noImageOutcome ?? outcomeOfWords(input.noImageWhy), why: input.noImageWhy };
  return { outcome: "not_asked", why: "no image was asked for (the bundle carries no record of the job's images)" };
}
