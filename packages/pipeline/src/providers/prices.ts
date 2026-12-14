/**
 * USD per million tokens. Text models: input, output, cached-read input and
 * cache-write input. Image models: text input and image output tokens.
 *
 * Anthropic rates are first-party list prices (cache read about 0.1x or less,
 * cache write 1.25x). OpenAI text rates are the owner's figures; their cached
 * input discount is not confirmed here, so cached tokens are charged at full
 * input price (conservative). SubQ rates are the published list prices at the
 * model's launch (2026-12-02); thinking tokens are billed as output.
 */
export interface TextPrice {
  in: number;
  out: number;
  cachedIn: number;
  cacheWrite: number;
}

export const TEXT_PRICES: Record<string, TextPrice> = {
  "anthropic:claude-haiku-5-5": { in: 0.1, out: 0.5, cachedIn: 0.01, cacheWrite: 0.125 },
  "anthropic:claude-sonnet-5-5": { in: 2, out: 10, cachedIn: 0.1, cacheWrite: 2.5 },
  "anthropic:claude-opus-5-5": { in: 4, out: 20, cachedIn: 0.2, cacheWrite: 5 },
  "openai:gpt-6-luna": { in: 0.1, out: 0.5, cachedIn: 0.1, cacheWrite: 0.1 },
  "openai:gpt-6.2-sol": { in: 2, out: 10, cachedIn: 2, cacheWrite: 2 },
  "openai:gpt-6.2-astra": { in: 8, out: 40, cachedIn: 8, cacheWrite: 8 },
  "subq:subq-savant-1.4": { in: 0.1, out: 0.5, cachedIn: 0.01, cacheWrite: 0.1 },
  "subq:subq-savant-latest": { in: 0.1, out: 0.5, cachedIn: 0.01, cacheWrite: 0.1 },
};

/** Unknown models are priced like the most expensive known model of their tier, so cost is never understated. */
export const TIER_FALLBACK_PRICE: Record<"small" | "mid" | "top", TextPrice> = {
  small: TEXT_PRICES["anthropic:claude-haiku-5-5"]!,
  mid: TEXT_PRICES["anthropic:claude-sonnet-5-5"]!,
  top: TEXT_PRICES["openai:gpt-6.2-astra"]!,
};

export interface ImagePrice {
  textIn: number;
  imageOut: number;
  /** Used when a response carries no usage object: measured medium 1024 image. */
  perImageFallback: number;
  /** Input image tokens of an edit. Not measured: assumed twice the text rate, so an edit is never understated. */
  imageIn?: number;
}

export const IMAGE_PRICES: Record<string, ImagePrice> = {
  "gpt-image-2.6-sunburst": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
  // Not separately measured; assumed no dearer than the main image model.
  "gpt-image-2.6-flare": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
};

export const MODERATION_PRICE = 0;
