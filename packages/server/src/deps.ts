import { loadConfig, type Config } from "./config";
import { awsLauncher, localLauncher, type Launcher } from "./jobs/launcher";
import { runJob } from "./jobs/run";
import { selectPipeline, type PipelineImpl } from "./pipeline";
import { createStorage } from "./storage";
import type { Storage } from "./storage/types";

export interface ApiContext {
  waitUntil?(p: Promise<unknown>): void;
  clientIp?: string;
}

export interface ServerDeps {
  config: Config;
  storage: Storage;
  pipeline: PipelineImpl;
  launcher: Launcher;
}

export function createDeps(overrides: Partial<ServerDeps> & { env?: Record<string, string | undefined> } = {}): ServerDeps {
  const config = overrides.config ?? loadConfig(overrides.env ?? process.env);
  const deps: ServerDeps = {
    config,
    storage: overrides.storage ?? createStorage(config),
    pipeline: overrides.pipeline ?? selectPipeline(config.pipeline),
    launcher: overrides.launcher!,
  };
  if (!overrides.launcher) {
    deps.launcher =
      config.storage === "aws"
        ? awsLauncher(config.region, config.workerFunctionName)
        : localLauncher((jobId) => runJob(jobId, deps));
  }
  return deps;
}

let defaults: ServerDeps | undefined;

export function defaultDeps(): ServerDeps {
  defaults ??= createDeps();
  return defaults;
}
