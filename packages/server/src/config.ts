import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { SHOTS_LIMITS, type ModelChoice } from "@gen/spec";

/**
 * Server configuration, read once from the environment.
 *
 * Everything that limits abuse or cost is configurable so an operator can
 * tighten it without a code change.
 */
export interface Config {
  storage: "local" | "aws";
  /** "real" uses @gen/pipeline, "fake" the fixture pipeline, "auto" real when it is available. */
  pipeline: "real" | "fake" | "auto";

  /** Jobs one client IP may create per UTC day. */
  maxJobsPerIpPerDay: number;
  /** Global spend cap per UTC day in USD; new jobs are refused once reached. */
  dailySpendCapUsd: number;
  /** When set, POST /api/jobs must present it (body accessCode or x-access-code header). */
  createAccessCode?: string;
  maxPromptChars: number;
  /**
   * The key GET /api/feedback (the operator's list of player feedback) asks for, in the
   * x-feedback-key header or ?key=. FEEDBACK_KEY, else the access code. With neither set
   * (local development) the list is open.
   */
  feedbackKey?: string;
  /** Comma-separated origins (or "*") allowed by CORS in the handler. Empty disables handler CORS. */
  allowedOrigins: string[];
  /** Use the leftmost X-Forwarded-For entry as the client IP (set when behind a trusted proxy). */
  trustForwardedFor: boolean;

  /** How long requestShots waits for the client, and how often it polls storage. */
  shotsWaitMs: number;
  /** Once the client has said it started rendering (POST /shots/started): how long, from the request, it keeps waiting. */
  shotsSlowWaitMs: number;
  shotsPollMs: number;

  /** Local adapter: where data files live and where the library folder is. */
  dataDir: string;
  libraryDir: string;
  /** Local adapter: absolute origin used to build file URLs (e.g. http://localhost:3000). */
  publicBaseUrl: string;

  /** AWS adapter. */
  region: string;
  tableName?: string;
  bucketName?: string;
  /** Public CDN origin, e.g. https://d123.cloudfront.net (no trailing slash). */
  cdnBase?: string;
  workerFunctionName?: string;

  /**
   * Model choices offered beside "default" (ApiHealth.models). "savant" is offered when the
   * server holds a SubQ credential: SUBQ_API_KEY set and not blank. Where the proxy injects
   * the real key the variable holds a placeholder, so a non-empty value is the whole test.
   * The same rule holds under PIPELINE=fake, so the web flow can be walked without model calls.
   */
  models: ModelChoice[];

  /**
   * Revising games after they are made (docs/feedback/streams/e-revise.md). On by default;
   * REVISIONS=0 or off switches it off: the revise route answers 503 revisions_off and the
   * creator gets no `revisions`, so the page shows no edit button.
   */
  revisions: boolean;
  /** Revision requests one address may make per UTC day, across every game (MAX_REVISIONS_PER_IP_PER_DAY). */
  maxRevisionsPerIpPerDay: number;
  /**
   * Play telemetry (POST /api/telemetry). Off (TELEMETRY=0): the route answers 204 and stores
   * nothing, and health stops advertising it, so collection stops without a client change.
   */
  telemetry: boolean;
  /** Telemetry batches one sender (a daily hash of the IP, never stored) may send per UTC day. */
  telemetryMaxPerSenderPerDay: number;
  /**
   * Telemetry batches stored per UTC day from everyone: caps the table's cost whatever the
   * senders claim to be (docs/OPERATIONS.md "Play telemetry" has the worst case).
   */
  telemetryMaxPerDay: number;
  /**
   * Batches per game per UTC day, whatever the sender: a caller who presents a new address per
   * request is not held by the per-sender caps, so these bound one game. Beyond any of the three
   * per-game caps a batch is answered 204 and not stored.
   */
  telemetryMaxBatchesPerGamePerDay: number;
  /** First batches of people's sessions (no `auto`) per game per UTC day, whatever the sender. */
  telemetryMaxSessionsPerGamePerDay: number;
  /** First batches of scripted sessions (`auto: true`) per game per UTC day, whatever the sender. */
  telemetryMaxAutoSessionsPerGamePerDay: number;
  /**
   * Play sessions (batches with seq 0, without `auto`) one sender may have recorded per game
   * per UTC day. Two count as people: one sender is then at most 2 of the 6 sessions a game
   * needs before the pipeline uses it (TELEMETRY_LIMITS.minPeopleForConfidence). A session
   * beyond it is answered 204 and not stored, and neither are its later batches.
   */
  telemetryMaxSessionsPerSenderPerGamePerDay: number;
  /**
   * The same for scripted sessions (`auto: true`), which never count as people anywhere; a
   * separate counter, so automated checks can play a game more often.
   */
  telemetryMaxAutoSessionsPerSenderPerGamePerDay: number;
  /**
   * Optional deploy-time secret mixed into the sender hash's salt on top of the random daily
   * secret held in storage. Never in the repository.
   */
  telemetrySalt?: string;

  /** Passed through to the pipeline as PipelineHost.env (per job, through jobEnv in models.ts). */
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

/** Walks up from `start` to the directory holding pnpm-workspace.yaml, or returns `start`. */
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
    telemetryMaxSessionsPerSenderPerGamePerDay: num(env, "TELEMETRY_MAX_SESSIONS_PER_SENDER_PER_GAME_PER_DAY", 2),
    telemetryMaxAutoSessionsPerSenderPerGamePerDay: num(env, "TELEMETRY_MAX_AUTO_SESSIONS_PER_SENDER_PER_GAME_PER_DAY", 40),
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
