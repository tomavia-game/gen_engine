import type { JsonSchema } from "../schema/builder";

export type Role = "small" | "mid" | "top";
export type ProviderId = "anthropic" | "openai" | "subq";
export type Effort = "low" | "medium" | "high";

export interface ModelRef {
  provider: ProviderId;
  model: string;
}

export const refString = (m: ModelRef) => `${m.provider}:${m.model}`;

export interface JsonRequest {
  role: Role;
  label: string;
  system: string;
  context?: string;
  user: string;
  schema: JsonSchema;
  schemaName: string;
  effort?: Effort;
  maxTokens?: number;
  timeoutMs: number;
  noRetry?: boolean;
  alternate?: string;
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
  fast?: boolean;
  prompt: string;
  size: "1024x1024" | "1536x1024" | "1024x1536";
  quality: "low" | "medium" | "high";
  transparent: boolean;
  format: "png" | "webp" | "jpeg";
  compression?: number;
  timeoutMs: number;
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

export interface Usage {
  tokensIn: number;
  tokensOut: number;
  cachedIn: number;
  cacheWrite: number;
  images: number;
  imageTokensOut?: number;
  imageTokensIn?: number;
}

export interface Models {
  json<T>(req: JsonRequest): Promise<T>;
  vision<T>(req: VisionRequest): Promise<T>;
  moderate(text: string): Promise<Moderation>;
  image(req: ImageRequest): Promise<ImageResult>;
  routing(): { small: ModelRef; mid: ModelRef; top: ModelRef; image: string; imageFast: string; notes: string[] };
}
