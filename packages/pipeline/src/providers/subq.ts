import { OpenAIProvider } from "./openai";
import type { Effort, ModelRef, Role } from "./types";

/**
 * SubQ (Subquadratic): an OpenAI-compatible API, so the provider is the OpenAI
 * client pointed at another base URL. What differs from OpenAI, measured against
 * the live API on 2026-12-03:
 *   - thinking cannot be turned off (effort "none" is a 400); minimal, low, medium and high are accepted;
 *   - images must be uploaded files: an inline `image_url` data URL is a 400, so
 *     vision requests are not sent here (see `resolveRouting`);
 *   - there is no moderation endpoint and no image generation.
 * How the pipeline talks to it is `SUBQ_PROFILE` below.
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

/**
 * How the model layer and the run's clock treat a provider that differs from the
 * Claude and OpenAI defaults. Only SubQ has one; every other provider has none, and
 * code that reads a profile does nothing different without it.
 */
export interface ProviderProfile {
  /** The effort sent for a stage's requested effort, per role. */
  effort(requested: Effort | undefined, role: Role): Effort;
  /** Output allowance for a stage's requested maximum: thinking tokens count as output. */
  maxTokens(requested: number | undefined): number;
  /**
   * "instructed": no json_schema format; the schema goes in the user turn and the reply is
   * validated, with one more call listing the problems. "strict": json_schema as for OpenAI,
   * still validated when `validate` is set.
   */
  json: "strict" | "instructed";
  validate: boolean;
  /** Per-call time caps (`Deadline.callTimeout`) are multiplied by this. */
  callScale: number;
  /** The run's overall deadline is multiplied by this (intake keeps its own). */
  deadlineScale: number;
  /** Calls one job keeps open at once on this provider; the rest queue. */
  maxConcurrent: number;
  /** A "too many open requests" 429 waits and tries again this many times (pauses double from `capacityWaitMs`). */
  capacityRetries: number;
  capacityWaitMs: number;
  /**
   * The provider's speed moves from day to day: the job measures it (providers/pace.ts) and stretches
   * what is left of its caps and deadline by tuned/measured. Absent: fixed scales only.
   */
  pace?: {
    /** Output tokens a second the scales above were tuned at. */
    tunedTokS: number;
    /** Assumed until a call is measured: slow, so the first calls are not cut off. */
    assumedTokS: number;
    /** The most the caps and deadline stretch. */
    maxFactor: number;
    /** A streamed call that is writing is stopped after this long with nothing new (providers/stream.ts). */
    idleMs: number;
  };
}

/**
 * Savant, measured on 2026-12-03 with the pipeline's real requests (docs/STATUS.md, "SubQ Savant"):
 *
 * - Throughput is 120 to 170 output tokens a second, and every call thinks for 2,000 to 10,000
 *   tokens whatever effort it asks for (minimal, low, medium and high gave the brief 3,800 to
 *   9,900 reasoning tokens with no order between them). So a top-tier call takes 45 to 95 s where
 *   Claude takes 20 to 40 s, and effort is not a lever on time: each tier keeps the effort its stage
 *   asks for, with high lowered to medium.
 * - Thinking counts against `max_output_tokens`, so every call gets its stage's allowance plus room
 *   for thinking. A reply that used the whole allowance comes back with status "completed", not
 *   "incomplete" (the client checks the count; see `OpenAIProvider` quirks).
 * - Strict json_schema decoding sometimes pads the reply with whitespace until the allowance runs
 *   out (one brief in ten ran 107 s and returned 9,000 tabs; another finished after 4,700 of them).
 *   Instructed JSON never did, and its replies matched the schema as often, so Savant is asked for
 *   instructed JSON and every reply is validated (SubQ also accepts schemas strict mode would
 *   reject, so strict was no guarantee either).
 * - Time caps double and the overall deadline grows by 1.8 (regional 306 s, open worlds 648 s;
 *   with the ladder's 90 s grace and a late review a job ends by about 800 s, under the worker Lambda's 900 s).
 * - The account allows about seven requests open at once per model ("Concurrent requests limit
 *   exceeded", 429, answered at once); an open world starts ten or more together. A job keeps at
 *   most six open and queues the rest; a 429 of that kind (other jobs on the same account) waits
 *   2, 4, 8 and 16 s before the model layer's ordinary single retry.
 */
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
  // 2026-12-14: 45 to 55 tokens a second, so a fixed doubling no longer fits (docs/STATUS.md). The
  // caps above hold at 140; slower than that, what is left stretches by 140/measured, at most 4 times.
  // Before the first call is measured the job assumes 60, today's pace, so the brief is not cut off.
  pace: { tunedTokS: 140, assumedTokS: 60, maxFactor: 4, idleMs: 30_000 },
};

/**
 * Output tokens (thinking included) Savant writes per stage, measured with the pipeline's real
 * requests on 2026-12-03 and 2026-12-14 (docs/STATUS.md, "SubQ Savant"). Two uses: a call that
 * times out bounds the pace (it wrote fewer than this in that time), and the run projects whether
 * what the creator asked for fits the worker's wall (stages/pace-plan.ts).
 */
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

/** The expected output of a call by its label (`skeleton_world` reads as `skeleton`, `missions_act2` as `missions_act`). */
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
    // Streamed so a slow call that is writing is let finish (providers/stream.ts); measured to stream on 2026-12-14.
    quirks: { fullAllowanceIsTruncated: true, plainRefusals: true, retryUnusableReplies: true, stream: true },
  });
}

/** Every text role on Savant. */
export function savantRoles(env: Record<string, string | undefined>, parse: (s: string) => ModelRef): Record<Role, ModelRef> {
  const ref = parse(env.MODEL_SAVANT?.trim() || SAVANT_MODEL);
  return { small: ref, mid: ref, top: ref };
}
