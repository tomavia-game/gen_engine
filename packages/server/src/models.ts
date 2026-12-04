import type { ModelChoice } from "@gen/spec";
import type { Config } from "./config";

/**
 * The model choice of a job (CreateJobRequest.model, Job.model).
 *
 * The choice is fixed when the job is created and stored on it, so every later phase
 * (note checks, plan, build), including the worker Lambda that loads the job from
 * storage, runs on the same models as intake did.
 */

/**
 * The choice a new job will really run on: the requested one when the server offers it,
 * otherwise undefined (the default). "default" is never returned, so it is never stored.
 */
export function effectiveModel(config: Config, requested: ModelChoice | undefined): ModelChoice | undefined {
  if (!requested || requested === "default") return undefined;
  return config.models.includes(requested) ? requested : undefined;
}

/**
 * PipelineHost.env for a job on `model`. A Savant job gets MODEL_PRESET=savant on top of
 * the server's environment; every other job gets the server's environment unchanged
 * (the same object, so the default path is exactly what it was before choices existed).
 */
export function jobEnv(config: Config, model: ModelChoice | undefined): Record<string, string | undefined> {
  if (model === "savant") return { ...config.env, MODEL_PRESET: "savant" };
  return config.env;
}
