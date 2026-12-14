import type { JobCost } from "@gen/spec";
import { IMAGE_PRICES, TEXT_PRICES, TIER_FALLBACK_PRICE, type TextPrice } from "./prices";
import type { Role, Usage } from "./types";

export interface CallRecord {
  label: string;
  /** "<provider>:<model>" for text, the image model id for images, "moderation" for moderation. */
  model: string;
  kind: "text" | "vision" | "image" | "moderation";
  usage: Usage;
  usd: number;
  ms: number;
  ok: boolean;
  note?: string;
  /** Provider stop reason (end_turn, max_tokens, refusal, completed, incomplete...). */
  stop?: string;
  /** The call used instructed JSON because the provider rejected the strict schema. */
  instructed?: boolean;
  /** On failure: the start of the raw model output, for diagnosis. */
  raw?: string;
}

export function textCost(model: string, u: Usage, role: Role = "top"): number {
  const p: TextPrice = TEXT_PRICES[model] ?? TIER_FALLBACK_PRICE[role];
  const fresh = Math.max(0, u.tokensIn - u.cachedIn - u.cacheWrite);
  return (fresh * p.in + u.cachedIn * p.cachedIn + u.cacheWrite * p.cacheWrite + u.tokensOut * p.out) / 1e6;
}

export function imageCost(model: string, u: Usage): number {
  const p = IMAGE_PRICES[model] ?? IMAGE_PRICES["gpt-image-2.6-sunburst"]!;
  if (!u.tokensIn && !u.imageTokensOut) return p.perImageFallback * u.images;
  return (u.tokensIn * p.textIn + (u.imageTokensIn ?? 0) * (p.imageIn ?? p.textIn * 2) + (u.imageTokensOut ?? u.tokensOut) * p.imageOut) / 1e6;
}

/** Collects every call of a job and turns it into JobCost. Safe to share across parallel stages. */
export class CostMeter {
  readonly calls: CallRecord[] = [];
  readonly notes: string[] = [];

  record(r: Omit<CallRecord, "usd">, role?: Role): CallRecord {
    const usd = r.kind === "image" ? imageCost(r.model, r.usage) : r.kind === "moderation" ? 0 : textCost(r.model, r.usage, role);
    const rec = { ...r, usd };
    this.calls.push(rec);
    return rec;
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

  /** Per-label breakdown for the dev script. */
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
