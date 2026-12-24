import { TEXT_PRICES, IMAGE_PRICES } from "@gen/pipeline/providers/prices";
import type { Subject } from "./record";

export interface SubjectDef extends Subject {
  env: Record<string, string>;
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
  text("anthropic", "claude-sonnet-5-6", "Claude Sonnet 5.6", "mid"),
  text("anthropic", "claude-opus-5-6", "Claude Opus 5.6", "top"),
  text("anthropic", "claude-fable-5-2", "Claude Fable 5.2", "top"),
  text("subq", "subq-savant-1.4", "SubQ Savant 1.4", "small"),
  text("subq", "subq-savant-1.5", "SubQ Savant 1.5", "small"),
  image("gpt-image-2.6-sunburst", "GPT Image 2.6 Sunburst"),
  image("gpt-image-2.6-flare", "GPT Image 2.6 Flare"),
  image("gpt-image-2.5-sunburst", "GPT Image 2.5 Sunburst"),
  image("gpt-image-2.5-flare", "GPT Image 2.5 Flare"),
  image("gpt-image-2", "GPT Image 2"),
  lineup("claude", "Claude (Haiku, Sonnet, Opus 5.5)", "anthropic", "anthropic:claude-haiku-5-5", "anthropic:claude-sonnet-5-5", "anthropic:claude-opus-5-5"),
  lineup("openai", "OpenAI (Luna, 6.2 Sol, 6.2 Astra)", "openai", "openai:gpt-6-luna", "openai:gpt-6.2-sol", "openai:gpt-6.2-astra"),
  lineup("openai-next", "OpenAI (Luna, 6.1 Terra, 6.3 Astra)", "openai", "openai:gpt-6-luna", "openai:gpt-6.1-terra", "openai:gpt-6.3-astra"),
  lineup("savant", "SubQ Savant 1.4 (every role)", "subq", "subq:subq-savant-1.4", "subq:subq-savant-1.4", "subq:subq-savant-1.4", { MODEL_PRESET: "savant" }),
  lineup("claude-next", "Claude (Haiku 5.5, Sonnet 5.6, Opus 5.6)", "anthropic", "anthropic:claude-haiku-5-5", "anthropic:claude-sonnet-5-6", "anthropic:claude-opus-5-6"),
  lineup("claude-fable", "Claude (Haiku 5.5, Sonnet 5.6, Fable 5.2)", "anthropic", "anthropic:claude-haiku-5-5", "anthropic:claude-sonnet-5-6", "anthropic:claude-fable-5-2"),
  lineup("savant-next", "SubQ Savant 1.5 (every role)", "subq", "subq:subq-savant-1.5", "subq:subq-savant-1.5", "subq:subq-savant-1.5", { MODEL_PRESET: "savant", MODEL_SAVANT: "subq:subq-savant-1.5" }),
];

export function findSubject(id: string): SubjectDef {
  const s = SUBJECTS.find((x) => x.id === id || x.id === `lineup-${id}`);
  if (!s) throw new Error(`unknown model or line-up "${id}"; known: ${SUBJECTS.map((x) => x.id).join(", ")}`);
  return s;
}

export function billedRefs(s: SubjectDef): string[] {
  if (s.kind === "image") return [s.models.model!];
  if (s.kind === "text") return [`${s.provider}:${s.models.model}`];
  return [s.models.small!, s.models.mid!, s.models.top!];
}

export const PRICE_STAND_INS: Record<string, string> = {
  "openai:gpt-6.1-terra": "openai:gpt-6.2-sol",
  "openai:gpt-6.3-astra": "openai:gpt-6.2-astra",
  "subq:subq-savant-1.5": "subq:subq-savant-1.4",
};

export function applyPriceStandIns(): void {
  for (const [ref, like] of Object.entries(PRICE_STAND_INS)) TEXT_PRICES[ref] ??= TEXT_PRICES[like]!;
}

export function priced(s: SubjectDef): boolean {
  return billedRefs(s).every((r) => (s.kind === "image" ? r in IMAGE_PRICES : r in TEXT_PRICES && !(r in PRICE_STAND_INS)));
}

export function providersOf(s: SubjectDef): Set<string> {
  if (s.kind !== "lineup") return new Set([s.provider]);
  return new Set(billedRefs(s).map((r) => r.split(":")[0]!));
}
