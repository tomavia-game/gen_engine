import type { JobCost } from "@gen/spec";
import { EDIT_IMAGE_IN_RATE_ESTIMATE, EDIT_IMAGE_IN_TOKENS_ESTIMATE, IMAGE_OUT_TOKENS_1024, IMAGE_PRICES, IMAGE_PROMPT_TOKENS_ESTIMATE, TEXT_PRICES, TIER_FALLBACK_PRICE, type TextPrice } from "./prices";
import type { ImageRequest, Role, Usage } from "./types";

export interface CallRecord {
  label: string;
  model: string;
  kind: "text" | "vision" | "image" | "moderation";
  usage: Usage;
  usd: number;
  ms: number;
  ok: boolean;
  note?: string;
  stop?: string;
  instructed?: boolean;
  raw?: string;
}

export function textCost(model: string, u: Usage, role: Role = "top"): number {
  const p: TextPrice = TEXT_PRICES[model] ?? TIER_FALLBACK_PRICE[role];
  const fresh = Math.max(0, u.tokensIn - u.cachedIn - u.cacheWrite);
  return (fresh * p.in + u.cachedIn * p.cachedIn + u.cacheWrite * p.cacheWrite + u.tokensOut * p.out) / 1e6;
}

const imagePrice = (model: string) => IMAGE_PRICES[model] ?? IMAGE_PRICES["gpt-image-2.6-sunburst"]!;

const isEdit = (u: Usage) => u.imageTokensIn !== undefined;

export function imageCost(model: string, u: Usage): number {
  const p = imagePrice(model);
  if (!u.tokensIn && !u.imageTokensOut) return p.perImageFallback * u.images;
  const imageIn = isEdit(u) && !u.imageTokensIn ? EDIT_IMAGE_IN_TOKENS_ESTIMATE : (u.imageTokensIn ?? 0);
  return (u.tokensIn * p.textIn + imageIn * (p.imageIn ?? p.textIn * EDIT_IMAGE_IN_RATE_ESTIMATE) + (u.imageTokensOut ?? u.tokensOut) * p.imageOut) / 1e6;
}

export interface ImageCallKind {
  size: ImageRequest["size"];
  quality: ImageRequest["quality"];
  edit?: boolean;
}

export function imageOutTokens(k: Pick<ImageCallKind, "size" | "quality">): number {
  const [w, h] = k.size.split("x").map(Number) as [number, number];
  return Math.ceil((IMAGE_OUT_TOKENS_1024[k.quality] * w * h) / (1024 * 1024));
}

export function imageHoldUsd(k: ImageCallKind): number {
  const usage: Usage = {
    tokensIn: IMAGE_PROMPT_TOKENS_ESTIMATE, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 1,
    imageTokensOut: imageOutTokens(k), ...(k.edit ? { imageTokensIn: EDIT_IMAGE_IN_TOKENS_ESTIMATE } : {}),
  };
  return Math.max(...Object.entries(IMAGE_PRICES).map(([model, p]) => Math.max(imageCost(model, usage), p.perImageFallback)));
}

export function editEstimate(model: string, u: Usage): string | undefined {
  if (!isEdit(u) || (!u.tokensIn && !u.imageTokensOut)) return undefined;
  const why = [
    ...(imagePrice(model).imageIn === undefined ? [`its rate assumed ${EDIT_IMAGE_IN_RATE_ESTIMATE}x the text input rate`] : []),
    ...(!u.imageTokensIn ? ["its token count not reported"] : []),
  ];
  return why.length ? `an image edit's input image was priced by estimate (${why.join("; ")})` : undefined;
}

export class CostMeter {
  readonly calls: CallRecord[] = [];
  readonly notes: string[] = [];

  private holds = new Set<{ usd: number }>();

  record(r: Omit<CallRecord, "usd">, role?: Role): CallRecord {
    const usd = r.kind === "image" ? imageCost(r.model, r.usage) : r.kind === "moderation" ? 0 : textCost(r.model, r.usage, role);
    const rec = { ...r, usd };
    this.calls.push(rec);
    const est = r.kind === "image" ? editEstimate(r.model, r.usage) : undefined;
    if (est) this.note(est);
    return rec;
  }

  reserve(usd: number): () => void {
    const h = { usd };
    this.holds.add(h);
    return () => void this.holds.delete(h);
  }

  get reserved(): number {
    let s = 0;
    for (const h of this.holds) s += h.usd;
    return s;
  }

  get committed(): number {
    return this.usd + this.reserved;
  }

  note(n: string) {
    if (!this.notes.includes(n)) this.notes.push(n);
  }

  get usd(): number {
    return this.calls.reduce((s, c) => s + c.usd, 0);
  }

  total(): JobCost {
    const sum = (f: (c: CallRecord) => number) => this.calls.reduce((s, c) => s + f(c), 0);
    const cost: JobCost = {
      usd: Math.round(this.usd * 10000) / 10000,
      tokensIn: sum((c) => (c.kind === "image" ? 0 : c.usage.tokensIn)),
      tokensOut: sum((c) => (c.kind === "image" ? 0 : c.usage.tokensOut)),
      images: sum((c) => c.usage.images),
    };
    if (this.notes.length) cost.notes = [...this.notes];
    return cost;
  }

  breakdown(): Record<string, { usd: number; ms: number; calls: number; tokensIn: number; tokensOut: number; model: string }> {
    const out: Record<string, { usd: number; ms: number; calls: number; tokensIn: number; tokensOut: number; model: string }> = {};
    for (const c of this.calls) {
      const b = (out[c.label] ??= { usd: 0, ms: 0, calls: 0, tokensIn: 0, tokensOut: 0, model: c.model });
      b.usd += c.usd;
      b.ms += c.ms;
      b.calls++;
      b.tokensIn += c.usage.tokensIn;
      b.tokensOut += c.usage.tokensOut;
    }
    return out;
  }
}
