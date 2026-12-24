import { OpenAIProvider } from "./openai";
import type { Effort, ModelRef, Role } from "./types";

export const SUBQ_BASE_URL = "https://api.subq.ai/v1";

export const SAVANT_MODEL = "subq:subq-savant-1.4";

export const MODEL_PRESETS = ["savant"] as const;
export type ModelPreset = (typeof MODEL_PRESETS)[number];

export function presetOf(env: Record<string, string | undefined>): ModelPreset | undefined {
  const p = env.MODEL_PRESET?.trim().toLowerCase();
  return p === "savant" ? "savant" : undefined;
}

export interface ProviderProfile {
  effort(requested: Effort | undefined, role: Role): Effort;
  maxTokens(requested: number | undefined): number;
  json: "strict" | "instructed";
  validate: boolean;
  callScale: number;
  deadlineScale: number;
  maxConcurrent: number;
  capacityRetries: number;
  capacityWaitMs: number;
  pace?: {
    tunedTokS: number;
    assumedTokS: number;
    maxFactor: number;
    idleMs: number;
  };
}

export const SUBQ_PROFILE: ProviderProfile = {
  effort: (requested) => (requested === "high" ? "medium" : (requested ?? "low")),
  maxTokens: (requested) => Math.min(48_000, (requested ?? 16_000) + 12_000),
  json: "instructed",
  validate: true,
  callScale: 2,
  deadlineScale: 1.8,
  maxConcurrent: 6,
  capacityRetries: 4,
  capacityWaitMs: 2_000,
  pace: { tunedTokS: 140, assumedTokS: 60, maxFactor: 4, idleMs: 30_000 },
};

export const SUBQ_STAGE_TOKENS: Record<string, number> = {
  intake: 3_800,
  pace_check: 1_500,
  brief: 10_000,
  brief_open: 6_000,
  brief_extras: 4_000,
  story: 19_000,
  skeleton: 10_000,
  missions_act: 12_000,
  narrative: 12_000,
  encounters: 8_000,
  rules: 6_000,
  tables: 6_000,
  text_repair: 6_000,
  comprehension: 3_000,
  repair: 8_000,
  content_review: 4_000,
};

export function expectedTokens(label: string): number | undefined {
  if (SUBQ_STAGE_TOKENS[label] !== undefined) return SUBQ_STAGE_TOKENS[label];
  const key = Object.keys(SUBQ_STAGE_TOKENS).filter((k) => label.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  return key ? SUBQ_STAGE_TOKENS[key] : undefined;
}

export function profileOf(ref: ModelRef): ProviderProfile | undefined {
  return ref.provider === "subq" ? SUBQ_PROFILE : undefined;
}

export function createSubQ(env: Record<string, string | undefined>): OpenAIProvider {
  return new OpenAIProvider(env.SUBQ_API_KEY, {
    baseURL: env.SUBQ_BASE_URL?.trim() || SUBQ_BASE_URL,
    quirks: { fullAllowanceIsTruncated: true, plainRefusals: true, retryUnusableReplies: true, stream: true },
  });
}

export function savantRoles(env: Record<string, string | undefined>, parse: (s: string) => ModelRef): Record<Role, ModelRef> {
  const ref = parse(env.MODEL_SAVANT?.trim() || SAVANT_MODEL);
  return { small: ref, mid: ref, top: ref };
}
