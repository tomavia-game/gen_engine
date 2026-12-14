/**
 * What can be measured: text models, image models and line-ups (the three text roles of a whole game).
 * A subject's `env` is laid over the process environment for its run; it is the only way a suite
 * chooses models, so every suite goes through the pipeline's own router.
 */
import { TEXT_PRICES, IMAGE_PRICES } from "@gen/pipeline/providers/prices";
import type { Subject } from "./record";

export interface SubjectDef extends Subject {
  env: Record<string, string>;
  /** The pipeline tier this model stands in (prices fall back by tier; reports group by it). */
  tier?: "small" | "mid" | "top";
}

const text = (provider: "openai" | "anthropic" | "subq", model: string, label: string, tier: "small" | "mid" | "top"): SubjectDef => {
  const ref = `${provider}:${model}`;
  return { kind: "text", id: model, label, provider, models: { model }, tier, env: { MODEL_SMALL: ref, MODEL_MID: ref, MODEL_TOP: ref, MODEL_PRESET: "" } };
};
const image = (model: string, label: string): SubjectDef => ({ kind: "image", id: model, label, provider: "openai", models: { model }, env: { MODEL_IMAGE: model, MODEL_IMAGE_FAST: model } });
const lineup = (id: string, label: string, provider: Subject["provider"], small: string, mid: string, top: string, extra: Record<string, string> = {}): SubjectDef => ({
  kind: "lineup", id: `lineup-${id}`, label, provider, models: { small, mid, top },
  env: { MODEL_SMALL: small, MODEL_MID: mid, MODEL_TOP: top, MODEL_PRESET: "", ...extra },
});

export const SUBJECTS: SubjectDef[] = [
  text("openai", "gpt-6-luna", "GPT-6 Luna", "small"),
  text("openai", "gpt-6.1-terra", "GPT-6.1 Terra", "mid"),
  text("openai", "gpt-6.2-sol", "GPT-6.2 Sol", "mid"),
  text("openai", "gpt-6.2-astra", "GPT-6.2 Astra", "top"),
  text("openai", "gpt-6.3-astra", "GPT-6.3 Astra", "top"),
  text("anthropic", "claude-haiku-5-5", "Claude Haiku 5.5", "small"),
  text("anthropic", "claude-sonnet-5-5", "Claude Sonnet 5.5", "mid"),
  text("anthropic", "claude-opus-5-5", "Claude Opus 5.5", "top"),
  text("subq", "subq-savant-1.4", "SubQ Savant 1.4", "small"),
  image("gpt-image-2.6-sunburst", "GPT Image 2.6 Sunburst"),
  image("gpt-image-2.6-flare", "GPT Image 2.6 Flare"),
  image("gpt-image-2.5-sunburst", "GPT Image 2.5 Sunburst"),
  image("gpt-image-2.5-flare", "GPT Image 2.5 Flare"),
  image("gpt-image-2", "GPT Image 2"),
  lineup("claude", "Claude (Haiku, Sonnet, Opus 5.5)", "anthropic", "anthropic:claude-haiku-5-5", "anthropic:claude-sonnet-5-5", "anthropic:claude-opus-5-5"),
  lineup("openai", "OpenAI (Luna, 6.2 Sol, 6.2 Astra)", "openai", "openai:gpt-6-luna", "openai:gpt-6.2-sol", "openai:gpt-6.2-astra"),
  lineup("openai-next", "OpenAI (Luna, 6.1 Terra, 6.3 Astra)", "openai", "openai:gpt-6-luna", "openai:gpt-6.1-terra", "openai:gpt-6.3-astra"),
  lineup("savant", "SubQ Savant 1.4 (every role)", "subq", "subq:subq-savant-1.4", "subq:subq-savant-1.4", "subq:subq-savant-1.4", { MODEL_PRESET: "savant" }),
];

export function findSubject(id: string): SubjectDef {
  const s = SUBJECTS.find((x) => x.id === id || x.id === `lineup-${id}`);
  if (!s) throw new Error(`unknown model or line-up "${id}"; known: ${SUBJECTS.map((x) => x.id).join(", ")}`);
  return s;
}

/** Provider-qualified refs a subject bills under, as the cost meter names them. */
export function billedRefs(s: SubjectDef): string[] {
  if (s.kind === "image") return [s.models.model!];
  if (s.kind === "text") return [`${s.provider}:${s.models.model}`];
  return [s.models.small!, s.models.mid!, s.models.top!];
}

/**
 * Models with no list price in the pipeline's table, and the priced model of the same tier whose
 * rates stand in. Without this the pipeline prices an unknown model by the ROLE a call ran in
 * (a top model asked in the small role would be billed at the small tier's rates), which made
 * estimated dollars depend on the suite. Runs of these models are marked `usdEstimated`.
 */
export const PRICE_STAND_INS: Record<string, string> = {
  "openai:gpt-6.1-terra": "openai:gpt-6.2-sol",
  "openai:gpt-6.3-astra": "openai:gpt-6.2-astra",
};

/** Puts the stand-in rates into the pipeline's table for this process. Safe to call more than once. */
export function applyPriceStandIns(): void {
  for (const [ref, like] of Object.entries(PRICE_STAND_INS)) TEXT_PRICES[ref] ??= TEXT_PRICES[like]!;
}

/** True when every model of the subject has a list price of its own; otherwise its dollars are estimates. */
export function priced(s: SubjectDef): boolean {
  return billedRefs(s).every((r) => (s.kind === "image" ? r in IMAGE_PRICES : r in TEXT_PRICES && !(r in PRICE_STAND_INS)));
}

/** Providers whose credentials a run of this subject needs. */
export function providersOf(s: SubjectDef): Set<string> {
  if (s.kind !== "lineup") return new Set([s.provider]);
  return new Set(billedRefs(s).map((r) => r.split(":")[0]!));
}
