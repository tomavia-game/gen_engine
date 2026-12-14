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
  /**
   * USD per million input image tokens of an edit, when known. No model has one yet: an edit is then priced at
   * `EDIT_IMAGE_IN_RATE_ESTIMATE` times `textIn`, and the job's cost notes say so (cost.ts `editEstimate`).
   */
  imageIn?: number;
}

/**
 * ESTIMATE, not a measured price. The rate of an edit's input image tokens, as a multiple of the model's text
 * input rate, for a model whose `ImagePrice.imageIn` is not set (none is). Twice the text rate is the ratio of
 * the earlier image model's published list (image input against text input), so an edit is not understated.
 * The token COUNT is measured: the image API returns it as `usage.input_tokens_details.image_tokens` and the
 * provider reads it (openai.ts). A measured rate comes from the provider's price list for the model; set it as
 * that model's `imageIn` and the estimate and its cost note go away.
 */
export const EDIT_IMAGE_IN_RATE_ESTIMATE = 2;

/**
 * ESTIMATE: the input image tokens of an edit whose response reports none (a usage object without
 * `input_tokens_details.image_tokens`). A generous guess for one 1024 px input picture; the cost note says so.
 */
export const EDIT_IMAGE_IN_TOKENS_ESTIMATE = 1500;

/**
 * Image output tokens of one 1024x1024 picture by quality: what the cost hold of an image in flight is
 * priced from (cost.ts `imageHoldUsd`). Medium is MEASURED: the medium 1024 image behind `perImageFallback`
 * ($0.045 = 100 text tokens at $5/M plus about 1,480 image tokens at $30/M), rounded up. Low and high are
 * ESTIMATES scaled from medium by the earlier image model's published token table (low about 0.26x, high about
 * 3.9x medium); no stage asks for them today. Other sizes scale by pixel area (1536x1024 is 1.5x).
 */
export const IMAGE_OUT_TOKENS_1024: Record<"low" | "medium" | "high", number> = { low: 400, medium: 1500, high: 5900 };

/**
 * ESTIMATE: the text tokens of an image prompt, generous. The longest is the title card's (the house style,
 * the brief's card line, the hero's look tags and library description: about 250 tokens); a sprite's or an
 * edit's is shorter.
 */
export const IMAGE_PROMPT_TOKENS_ESTIMATE = 600;

export const IMAGE_PRICES: Record<string, ImagePrice> = {
  "gpt-image-2.6-sunburst": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
  // Not separately measured; assumed no dearer than the main image model.
  "gpt-image-2.6-flare": { textIn: 5, imageOut: 30, perImageFallback: 0.045 },
};

export const MODERATION_PRICE = 0;
