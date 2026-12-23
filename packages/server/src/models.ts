import type { ModelChoice } from "@gen/spec";
import type { Config } from "./config";

export function effectiveModel(config: Config, requested: ModelChoice | undefined): ModelChoice | undefined {
  if (!requested || requested === "default") return undefined;
  return config.models.includes(requested) ? requested : undefined;
}

export function jobEnv(config: Config, model: ModelChoice | undefined): Record<string, string | undefined> {
  if (model === "savant") return { ...config.env, MODEL_PRESET: "savant" };
  return config.env;
}
