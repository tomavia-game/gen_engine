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
  "anthropic:claude-sonnet-5-6": { in: 2, out: 10, cachedIn: 0.1, cacheWrite: 2.5 },
  "anthropic:claude-opus-5-6": { in: 4, out: 20, cachedIn: 0.2, cacheWrite: 5 },
  "anthropic:claude-fable-5-2": { in: 8, out: 40, cachedIn: 0.2, cacheWrite: 10 },
  "anthropic:claude-fable-5-1": { in: 10, out: 50, cachedIn: 0.25, cacheWrite: 12.5 },
  "anthropic:claude-sonnet-5": { in: 2, out: 10, cachedIn: 0.2, cacheWrite: 2.5 },
  "anthropic:claude-opus-5": { in: 5, out: 25, cachedIn: 0.5, cacheWrite: 6.25 },
  "anthropic:claude-opus-4-8": { in: 5, out: 25, cachedIn: 0.5, cacheWrite: 6.25 },
  "openai:gpt-6-luna": { in: 0.1, out: 0.5, cachedIn: 0.1, cacheWrite: 0.1 },
  "openai:gpt-6.2-sol": { in: 2, out: 10, cachedIn: 2, cacheWrite: 2 },
  "openai:gpt-6.2-astra": { in: 8, out: 40, cachedIn: 8, cacheWrite: 8 },
  "openai:gpt-6.3-astra": { in: 8, out: 40, cachedIn: 8, cacheWrite: 8 },
  "subq:subq-savant-1.4": { in: 0.1, out: 0.5, cachedIn: 0.01, cacheWrite: 0.1 },
  "subq:subq-savant-latest": { in: 0.1, out: 0.5, cachedIn: 0.01, cacheWrite: 0.1 },
};

export const TIER_FALLBACK_PRICE: Record<"small" | "mid" | "top", TextPrice> = {
  small: TEXT_PRICES["anthropic:claude-haiku-5-5"]!,
  mid: TEXT_PRICES["anthropic:claude-sonnet-5-6"]!,
  top: TEXT_PRICES["openai:gpt-6.2-astra"]!,
};

export interface ImagePrice {
  textIn: number;
  imageOut: number;
  perImageFallback: number;
  imageIn?: number;
}

export const EDIT_IMAGE_IN_RATE_ESTIMATE = 2;

export const EDIT_IMAGE_IN_TOKENS_ESTIMATE = 1500;

export const IMAGE_OUT_TOKENS_1024: Record<"low" | "medium" | "high", number> = { low: 400, medium: 1500, high: 5900 };

export const IMAGE_PROMPT_TOKENS_ESTIMATE = 600;

export const IMAGE_PRICES: Record<string, ImagePrice> = {
  "gpt-image-2.6-sunburst": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
  "gpt-image-2.6-flare": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
};

export const MODERATION_PRICE = 0;
