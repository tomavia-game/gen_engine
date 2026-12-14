import type { JsonSchema } from "../schema/builder";

export type Role = "small" | "mid" | "top";
export type ProviderId = "anthropic" | "openai" | "subq";
export type Effort = "low" | "medium" | "high";

export interface ModelRef {
  provider: ProviderId;
  model: string;
}

export const refString = (m: ModelRef) => `${m.provider}:${m.model}`;

/** One structured-JSON generation. */
export interface JsonRequest {
  role: Role;
  /** Short name for logs and cost records, e.g. "brief". */
  label: string;
  /** Stable instructions and vocabulary. Cached; must be byte-identical across games for a view. */
  system: string;
  /** Semi-stable context placed right after the system prompt (pattern cards). Also cached when long. */
  context?: string;
  /** Everything that varies per game. */
  user: string;
  schema: JsonSchema;
  schemaName: string;
  effort?: Effort;
  maxTokens?: number;
  timeoutMs: number;
  /** Skip the provider-level retry (the caller has a faster fallback of its own). */
  noRetry?: boolean;
}

export interface ImageInput {
  mediaType: string;
  base64: string;
}

export interface VisionRequest extends JsonRequest {
  images: ImageInput[];
}

export interface ImageRequest {
  label: string;
  /** Use MODEL_IMAGE_FAST instead of MODEL_IMAGE. */
  fast?: boolean;
  prompt: string;
  size: "1024x1024" | "1536x1024" | "1024x1536";
  quality: "low" | "medium" | "high";
  transparent: boolean;
  /** jpeg for opaque images that must decode everywhere (the title card doubles as the share image). */
  format: "png" | "webp" | "jpeg";
  /** 0-100 for webp and jpeg output; lower is smaller. */
  compression?: number;
  timeoutMs: number;
  /**
   * An image edit: the picture(s) the new one is made from (the visual plan's state images edit the game's
   * own sprite so the new pose is the same character). Absent: a plain generation, exactly as before.
   */
  images?: ImageInput[];
}

export interface ImageResult {
  bytes: Uint8Array;
  mime: string;
}

export interface Moderation {
  flagged: boolean;
  categories: string[];
}

/** Token and image usage of one call, before pricing. */
export interface Usage {
  tokensIn: number;
  tokensOut: number;
  /** Input tokens served from a prompt cache. Included in tokensIn. */
  cachedIn: number;
  /** Input tokens written to a prompt cache. Included in tokensIn. */
  cacheWrite: number;
  images: number;
  /** Image models: text input tokens and image output tokens are priced separately. */
  imageTokensOut?: number;
  /** Image edits: the input image's tokens, priced apart from the prompt's text tokens. */
  imageTokensIn?: number;
}

/** What every stage talks to. Implemented by the router over real providers, or by a fake in tests. */
export interface Models {
  json<T>(req: JsonRequest): Promise<T>;
  vision<T>(req: VisionRequest): Promise<T>;
  moderate(text: string): Promise<Moderation>;
  image(req: ImageRequest): Promise<ImageResult>;
  /** Model per role after env overrides and fallbacks, for logs. */
  routing(): { small: ModelRef; mid: ModelRef; top: ModelRef; image: string; imageFast: string; notes: string[] };
}
