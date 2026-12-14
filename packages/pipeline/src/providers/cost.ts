import type { JobCost } from "@gen/spec";
import { EDIT_IMAGE_IN_RATE_ESTIMATE, EDIT_IMAGE_IN_TOKENS_ESTIMATE, IMAGE_OUT_TOKENS_1024, IMAGE_PRICES, IMAGE_PROMPT_TOKENS_ESTIMATE, TEXT_PRICES, TIER_FALLBACK_PRICE, type TextPrice } from "./prices";
import type { ImageRequest, Role, Usage } from "./types";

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

const imagePrice = (model: string) => IMAGE_PRICES[model] ?? IMAGE_PRICES["gpt-image-2.6-sunburst"]!;

/** An edit's usage: the provider sets `imageTokensIn` (possibly 0, when unreported) only on an edit. */
const isEdit = (u: Usage) => u.imageTokensIn !== undefined;

export function imageCost(model: string, u: Usage): number {
  const p = imagePrice(model);
  if (!u.tokensIn && !u.imageTokensOut) return p.perImageFallback * u.images;
  const imageIn = isEdit(u) && !u.imageTokensIn ? EDIT_IMAGE_IN_TOKENS_ESTIMATE : (u.imageTokensIn ?? 0);
  return (u.tokensIn * p.textIn + imageIn * (p.imageIn ?? p.textIn * EDIT_IMAGE_IN_RATE_ESTIMATE) + (u.imageTokensOut ?? u.tokensOut) * p.imageOut) / 1e6;
}

/** What an image call asks for, as far as its price goes. */
export interface ImageCallKind {
  size: ImageRequest["size"];
  quality: ImageRequest["quality"];
  /** An edit: one input picture is sent with the prompt. */
  edit?: boolean;
}

/** Image output tokens of one picture of this size and quality (prices.ts `IMAGE_OUT_TOKENS_1024`, scaled by area). */
export function imageOutTokens(k: Pick<ImageCallKind, "size" | "quality">): number {
  const [w, h] = k.size.split("x").map(Number) as [number, number];
  return Math.ceil((IMAGE_OUT_TOKENS_1024[k.quality] * w * h) / (1024 * 1024));
}

/**
 * The most one attempt of an image call of this kind can cost, priced by `imageCost` at the dearest known image
 * model (an unknown one is priced as the main model, never dearer): a generous prompt, the edit's input picture
 * at the estimate `imageCost` itself uses when none is reported, and the picture's output tokens. Never below
 * `perImageFallback`, what a timed-out attempt is booked at (router.ts `paidOnFailure`). This is what the asset
 * stage holds on the meter for an image in flight (resolve.ts `takeImage`).
 */
export function imageHoldUsd(k: ImageCallKind): number {
  const usage: Usage = {
    tokensIn: IMAGE_PROMPT_TOKENS_ESTIMATE, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 1,
    imageTokensOut: imageOutTokens(k), ...(k.edit ? { imageTokensIn: EDIT_IMAGE_IN_TOKENS_ESTIMATE } : {}),
  };
  return Math.max(...Object.entries(IMAGE_PRICES).map(([model, p]) => Math.max(imageCost(model, usage), p.perImageFallback)));
}

/** How an edit's input image was priced by estimate (prices.ts), for the job's cost notes; undefined when measured or not an edit. */
export function editEstimate(model: string, u: Usage): string | undefined {
  if (!isEdit(u) || (!u.tokensIn && !u.imageTokensOut)) return undefined;
  const why = [
    ...(imagePrice(model).imageIn === undefined ? [`its rate assumed ${EDIT_IMAGE_IN_RATE_ESTIMATE}x the text input rate`] : []),
    ...(!u.imageTokensIn ? ["its token count not reported"] : []),
  ];
  return why.length ? `an image edit's input image was priced by estimate (${why.join("; ")})` : undefined;
}

/** Collects every call of a job and turns it into JobCost. Safe to share across parallel stages. */
export class CostMeter {
  readonly calls: CallRecord[] = [];
  readonly notes: string[] = [];

  /** Estimated cost of calls under way (`reserve`), not yet in `calls`. */
  private holds = new Set<{ usd: number }>();

  record(r: Omit<CallRecord, "usd">, role?: Role): CallRecord {
    const usd = r.kind === "image" ? imageCost(r.model, r.usage) : r.kind === "moderation" ? 0 : textCost(r.model, r.usage, role);
    const rec = { ...r, usd };
    this.calls.push(rec);
    const est = r.kind === "image" ? editEstimate(r.model, r.usage) : undefined;
    if (est) this.note(est);
    return rec;
  }

  /**
   * Hold the estimated cost of a call that has started (an image in flight) until it settles: `committed` counts
   * it, so a spend cap checked while several calls are under way stops before the cap, not after they all land.
   * Returns the release, to call once the call has settled (its real cost is then in `calls`); a second call is a no-op.
   */
  reserve(usd: number): () => void {
    const h = { usd };
    this.holds.add(h);
    return () => void this.holds.delete(h);
  }

  /** Estimated cost of calls still under way. */
  get reserved(): number {
    let s = 0;
    for (const h of this.holds) s += h.usd;
    return s;
  }

  /** What the job has spent plus what is held for calls still under way: what a spend cap is checked against. */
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
