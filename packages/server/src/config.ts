import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { SHOTS_LIMITS, type ModelChoice } from "@gen/spec";

export interface Config {
  storage: "local" | "aws";
  pipeline: "real" | "fake" | "auto";

  maxJobsPerIpPerDay: number;
  dailySpendCapUsd: number;
  createAccessCode?: string;
  maxPromptChars: number;
  feedbackKey?: string;
  allowedOrigins: string[];
  trustForwardedFor: boolean;

  shotsWaitMs: number;
  shotsSlowWaitMs: number;
  shotsPollMs: number;

  dataDir: string;
  libraryDir: string;
  publicBaseUrl: string;

  region: string;
  tableName?: string;
  bucketName?: string;
  cdnBase?: string;
  workerFunctionName?: string;

  models: ModelChoice[];

  revisions: boolean;
  maxRevisionsPerIpPerDay: number;
  telemetry: boolean;
  telemetryMaxPerSenderPerDay: number;
  telemetryMaxPerDay: number;
  telemetryMaxBatchesPerGamePerDay: number;
  telemetryMaxSessionsPerGamePerDay: number;
  telemetryMaxAutoSessionsPerGamePerDay: number;
  telemetryMaxSessionsPerSenderPerGamePerDay: number;
  telemetryMaxAutoSessionsPerSenderPerGamePerDay: number;
  telemetryMaxProbeSessionsPerGamePerDay: number;
  telemetryMaxProbeSessionsPerSenderPerGamePerDay: number;
  telemetrySalt?: string;

  env: Record<string, string | undefined>;
}

type Env = Record<string, string | undefined>;

function num(env: Env, key: string, fallback: number): number {
  const raw = env[key];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Config ${key} must be a non-negative number, got "${raw}"`);
  return n;
}

function bool(env: Env, key: string, fallback: boolean): boolean {
  const raw = env[key]?.trim().toLowerCase();
  if (!raw) return fallback;
  return raw === "1" || raw === "true" || raw === "yes";
}

export function findRepoRoot(start = process.cwd()): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const up = dirname(dir);
    if (up === dir) return resolve(start);
    dir = up;
  }
}

export function loadConfig(env: Env = process.env): Config {
  const storage = (env.STORAGE ?? "local").trim();
  if (storage !== "local" && storage !== "aws") throw new Error(`STORAGE must be "local" or "aws", got "${storage}"`);
  const pipeline = (env.PIPELINE ?? "auto").trim();
  if (pipeline !== "real" && pipeline !== "fake" && pipeline !== "auto") {
    throw new Error(`PIPELINE must be "real", "fake" or "auto", got "${pipeline}"`);
  }
  const root = storage === "local" ? findRepoRoot() : process.cwd();
  const port = env.PORT?.trim() || "3000";
  const cfg: Config = {
    storage,
    pipeline,
    maxJobsPerIpPerDay: num(env, "MAX_JOBS_PER_IP_PER_DAY", 8),
    dailySpendCapUsd: num(env, "DAILY_SPEND_CAP_USD", 50),
    createAccessCode: env.CREATE_ACCESS_CODE?.trim() || undefined,
    feedbackKey: env.FEEDBACK_KEY?.trim() || env.CREATE_ACCESS_CODE?.trim() || undefined,
    maxPromptChars: num(env, "MAX_PROMPT_CHARS", 600),
    allowedOrigins: (env.ALLOWED_ORIGIN ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    trustForwardedFor: bool(env, "TRUST_FORWARDED_FOR", storage === "local"),
    shotsWaitMs: num(env, "SHOTS_WAIT_MS", SHOTS_LIMITS.waitMs),
    shotsSlowWaitMs: num(env, "SHOTS_SLOW_WAIT_MS", SHOTS_LIMITS.slowWaitMs),
    shotsPollMs: num(env, "SHOTS_POLL_MS", 1_000),
    dataDir: resolve(env.DATA_DIR?.trim() || join(root, ".data")),
    libraryDir: resolve(env.LIBRARY_DIR?.trim() || join(root, "library")),
    publicBaseUrl: (env.PUBLIC_BASE_URL?.trim() || `http://localhost:${port}`).replace(/\/+$/, ""),
    region: env.AWS_REGION?.trim() || "us-east-2",
    tableName: env.TABLE_NAME?.trim() || undefined,
    bucketName: env.BUCKET_NAME?.trim() || undefined,
    cdnBase: env.CDN_BASE?.trim().replace(/\/+$/, "") || undefined,
    workerFunctionName: env.WORKER_FUNCTION_NAME?.trim() || undefined,
    models: env.SUBQ_API_KEY?.trim() ? ["savant"] : [],
    revisions: !["0", "off", "false", "no"].includes((env.REVISIONS ?? "").trim().toLowerCase()),
    maxRevisionsPerIpPerDay: num(env, "MAX_REVISIONS_PER_IP_PER_DAY", 12),
    telemetry: bool(env, "TELEMETRY", true),
    telemetryMaxPerSenderPerDay: num(env, "TELEMETRY_MAX_BATCHES_PER_SENDER_PER_DAY", 3000),
    telemetryMaxPerDay: num(env, "TELEMETRY_MAX_BATCHES_PER_DAY", 20_000),
    telemetryMaxBatchesPerGamePerDay: num(env, "TELEMETRY_MAX_BATCHES_PER_GAME_PER_DAY", 6_000),
    telemetryMaxSessionsPerGamePerDay: num(env, "TELEMETRY_MAX_SESSIONS_PER_GAME_PER_DAY", 300),
    telemetryMaxAutoSessionsPerGamePerDay: num(env, "TELEMETRY_MAX_AUTO_SESSIONS_PER_GAME_PER_DAY", 200),
    telemetryMaxSessionsPerSenderPerGamePerDay: num(env, "TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY", 20),
    telemetryMaxAutoSessionsPerSenderPerGamePerDay: num(env, "TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY", 40),
    telemetryMaxProbeSessionsPerGamePerDay: num(env, "TELEMETRY_MAX_PROBE_SESSIONS_PER_GAME_PER_DAY", 100),
    telemetryMaxProbeSessionsPerSenderPerGamePerDay: num(env, "TELEMETRY_MAX_PROBE_SESSIONS_PER_SENDER_PER_GAME_PER_DAY", 50),
    telemetrySalt: env.TELEMETRY_SALT?.trim() || undefined,
    env,
  };
  if (storage === "aws") {
    for (const key of ["tableName", "bucketName", "cdnBase"] as const) {
      if (!cfg[key]) throw new Error(`STORAGE=aws needs ${key === "tableName" ? "TABLE_NAME" : key === "bucketName" ? "BUCKET_NAME" : "CDN_BASE"}`);
    }
  }
  return cfg;
}
