import { MODEL_CHOICES, type ApiHealth, type Job, type ModelChoice } from "@gen/spec";

export const SAVANT_COPY = {
  label: "Write it with SubQ Savant",
  help: "A small, low-cost model writes your game. It is slower: a game can take up to fifteen minutes. When the model is running slowly, an open world may be made as a smaller game with regions instead, and the game may come out simpler.",
  tag: "Written with SubQ Savant",
  short: "SubQ Savant",
} as const;

const KNOWN = new Set<string>(MODEL_CHOICES);

export function offeredModels(health: Pick<ApiHealth, "models"> | null | undefined): ModelChoice[] {
  const list = Array.isArray(health?.models) ? health.models : [];
  const out: ModelChoice[] = [];
  for (const m of list) {
    if (typeof m === "string" && KNOWN.has(m) && m !== "default" && !out.includes(m)) out.push(m);
  }
  return out;
}

export function asModelChoice(value: unknown): ModelChoice {
  return typeof value === "string" && KNOWN.has(value) ? (value as ModelChoice) : "default";
}

export function effectiveModel(remembered: ModelChoice, offered: readonly ModelChoice[]): ModelChoice {
  return remembered !== "default" && offered.includes(remembered) ? remembered : "default";
}

export function jobModel(job: Pick<Job, "model"> | null | undefined): ModelChoice {
  return job?.model === "savant" ? "savant" : "default";
}

export function modelTag(model: ModelChoice | undefined): string | undefined {
  return model === "savant" ? SAVANT_COPY.tag : undefined;
}
