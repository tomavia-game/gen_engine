import { OpenAIProvider } from "./openai";
import type { ModelRef, Role } from "./types";

/**
 * SubQ (Subquadratic): an OpenAI-compatible API, so the provider is the OpenAI
 * client pointed at another base URL. What differs from OpenAI, measured against
 * the live API on 2026-12-03:
 *   - thinking cannot be turned off (effort "none" is a 400); low, medium and high are accepted;
 *   - images must be uploaded files: an inline `image_url` data URL is a 400, so
 *     vision requests are not sent here (see `resolveRouting`);
 *   - there is no moderation endpoint and no image generation.
 */
export const SUBQ_BASE_URL = "https://api.subq.ai/v1";

/** The model every text role runs on under MODEL_PRESET=savant. MODEL_SAVANT overrides it. */
export const SAVANT_MODEL = "subq:subq-savant-1.4";

export const MODEL_PRESETS = ["savant"] as const;
export type ModelPreset = (typeof MODEL_PRESETS)[number];

export function presetOf(env: Record<string, string | undefined>): ModelPreset | undefined {
  const p = env.MODEL_PRESET?.trim().toLowerCase();
  return p === "savant" ? "savant" : undefined;
}

export function createSubQ(env: Record<string, string | undefined>): OpenAIProvider {
  return new OpenAIProvider(env.SUBQ_API_KEY, { baseURL: env.SUBQ_BASE_URL?.trim() || SUBQ_BASE_URL });
}

/** Every text role on Savant. */
export function savantRoles(env: Record<string, string | undefined>, parse: (s: string) => ModelRef): Record<Role, ModelRef> {
  const ref = parse(env.MODEL_SAVANT?.trim() || SAVANT_MODEL);
  return { small: ref, mid: ref, top: ref };
}
