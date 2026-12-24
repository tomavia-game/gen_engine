import type { ApiHealth, ApproveJobRequest, FeedbackListItem, SendFeedbackRequest, CreateJobRequest, GameBundle, GameRecord, Job, ModelChoice, PlayDataGameResponse, PlayDataListResponse, ReviseGameRequest, Shot, ControlsSpec, SaveControlsRequest } from "@gen/spec";
import type { ErrorCode } from "@gen/server/errors";
import { getAccessCode } from "./creator";
import { offeredModels } from "./models";

export class ApiError extends Error {
  readonly status: number;
  readonly transient: boolean;
  readonly code?: string;
  readonly outside: boolean;
  constructor(message: string, status: number, transient: boolean, code?: string, outside = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.transient = transient;
    this.outside = outside;
    if (code) this.code = code;
  }
}

export function isTransientStatus(status: number): boolean {
  return status === 0 || status === 408 || status === 425 || status === 429 || status >= 500;
}

const NOT_PROCESSED = new Set([425, 429, 503]);

type RetryPolicy = "idempotent" | "unprocessed-only" | "none";

export interface ApiClientOptions {
  base?: string;
  fetch?: typeof fetch;
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const FRIENDLY: Record<number, string> = {
  0: "We couldn't reach the workshop. Check your connection and try again.",
  404: "We couldn't find that.",
  413: "That was too large to send.",
  429: "The workshop is busy right now. Give it a minute and try again.",
};

const OWN_CODES: Record<ErrorCode, true> = {
  bad_request: true,
  invalid_json: true,
  payload_too_large: true,
  unauthorized: true,
  forbidden: true,
  not_found: true,
  method_not_allowed: true,
  conflict: true,
  rate_limited: true,
  budget_exhausted: true,
  refused: true,
  invalid_telemetry: true,
  unknown_game: true,
  unavailable: true,
  revision_limit: true,
  revision_running: true,
  revision_broken: true,
  revisions_off: true,
  internal: true,
};

function ownError(body: unknown): { message: string; code?: ErrorCode } | undefined {
  if (!body || typeof body !== "object") return undefined;
  const { error, code } = body as { error?: unknown; code?: unknown };
  if (typeof error !== "string" || !error) return undefined;
  if (code === undefined) return { message: error };
  return typeof code === "string" && Object.hasOwn(OWN_CODES, code) ? { message: error, code: code as ErrorCode } : undefined;
}

export const UNREACHABLE = "We can't reach the workshop right now.";

async function errorFromResponse(res: Response): Promise<ApiError> {
  const status = res.status;
  const own = ownError(await res.json().catch(() => undefined));
  if (own) return new ApiError(own.message, status, isTransientStatus(status), own.code);
  const message = FRIENDLY[status] ?? (status >= 500 ? "Something went wrong in the workshop. Please try again." : `${UNREACHABLE} Please try again in a moment.`);
  return new ApiError(message, status, isTransientStatus(status), undefined, true);
}

export function backoffDelay(attempt: number, baseMs: number, maxMs: number, rand: () => number = Math.random): number {
  const cap = Math.min(maxMs, baseMs * 2 ** (attempt - 1));
  return Math.round(cap / 2 + rand() * (cap / 2));
}

function retryAfterMs(res: Response | undefined): number | undefined {
  const h = res?.headers.get("retry-after");
  if (!h) return undefined;
  const secs = Number(h);
  return Number.isFinite(secs) ? Math.min(secs * 1000, 30_000) : undefined;
}

export function createApiClient(opts: ApiClientOptions = {}) {
  const base = (opts.base ?? "").replace(/\/+$/, "");
  const doFetch = opts.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const retries = opts.retries ?? 3;
  const baseDelay = opts.baseDelayMs ?? 400;
  const maxDelay = opts.maxDelayMs ?? 5_000;
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function request<T>(url: string, init: RequestInit, policy: RetryPolicy): Promise<T> {
    let lastError: ApiError | undefined;
    let lastWait: number | undefined;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) {
        await sleep(lastWait ?? backoffDelay(attempt, baseDelay, maxDelay));
        lastWait = undefined;
      }
      let res: Response | undefined;
      try {
        const signal = typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(timeoutMs) : undefined;
        res = await doFetch(url, { ...init, signal: init.signal ?? signal });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError" && init.signal?.aborted) throw err;
        lastError = new ApiError(FRIENDLY[0], 0, true);
        if (policy === "idempotent") continue;
        throw lastError;
      }
      if (res.ok) {
        try {
          return (await res.json()) as T;
        } catch {
          throw new ApiError("The workshop sent back something we couldn't read.", res.status, false, undefined, true);
        }
      }
      lastError = await errorFromResponse(res);
      const canRetry =
        policy === "idempotent" ? lastError.transient : policy === "unprocessed-only" ? NOT_PROCESSED.has(res.status) : false;
      if (!canRetry || (lastError.outside && res.status < 500)) throw lastError;
      lastWait = retryAfterMs(res);
    }
    throw lastError ?? new ApiError(FRIENDLY[0], 0, true);
  }

  const json = (method: string, body?: unknown): RequestInit => ({
    method,
    headers: body === undefined ? { accept: "application/json" } : { "content-type": "application/json", accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const path = (p: string) => `${base}/api${p}`;
  const enc = encodeURIComponent;

  const keyed = (key?: string): RequestInit => {
    const init = json("GET");
    return key ? { ...init, headers: { ...(init.headers as Record<string, string>), "x-feedback-key": key } } : init;
  };

  let healthOnce: Promise<ApiHealth | null> | undefined;
  function health(): Promise<ApiHealth | null> {
    if (!healthOnce) {
      healthOnce = request<ApiHealth>(path("/health"), json("GET"), "idempotent").catch(() => {
        healthOnce = undefined;
        return null;
      });
    }
    return healthOnce;
  }

  return {
    async createJob(prompt: string, accessCode: string = getAccessCode(), model: ModelChoice = "default"): Promise<Job> {
      const body: CreateJobRequest = accessCode ? { prompt, accessCode } : { prompt };
      if (model !== "default" && offeredModels(await health()).includes(model)) body.model = model;
      return (await request<{ job: Job }>(path("/jobs"), json("POST", body), "unprocessed-only")).job;
    },
    health,
    async needsAccessCode(): Promise<boolean> {
      return (await health())?.accessCode === true;
    },
    async offeredModels(): Promise<ModelChoice[]> {
      return offeredModels(await health());
    },
    async startJob(id: string, answers: Record<string, string>, mature = false, extra: { notes?: string; review?: boolean; controls?: ControlsSpec } = {}): Promise<Job> {
      const body = {
        answers,
        ...(mature ? { mature: true } : {}),
        ...(extra.notes ? { notes: extra.notes } : {}),
        ...(extra.review ? { review: true } : {}),
        ...(extra.controls ? { controls: extra.controls } : {}),
      };
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}/start`), json("POST", body), "unprocessed-only")).job;
    },
    async approveJob(id: string, editToken: string, changes?: string): Promise<Job> {
      const body: ApproveJobRequest & { editToken: string } = { editToken, ...(changes ? { changes } : {}) };
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}/approve`), json("POST", body), "unprocessed-only")).job;
    },
    async getJob(id: string, init?: { signal?: AbortSignal }): Promise<Job> {
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}`), { ...json("GET"), signal: init?.signal }, "idempotent")).job;
    },
    async postShots(id: string, shots: Shot[]): Promise<Job> {
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}/shots`), json("POST", { shots }), "idempotent")).job;
    },
    async postShotsStarted(id: string): Promise<Job> {
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}/shots/started`), json("POST"), "idempotent")).job;
    },
    async getGame(id: string, opts: { editToken?: string } = {}): Promise<GameRecord> {
      const init = json("GET");
      if (opts.editToken) init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": opts.editToken };
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}`), init, "idempotent")).game;
    },
    async reviseGame(id: string, body: ReviseGameRequest): Promise<{ job: Job; game: GameRecord }> {
      const init = json("POST", body);
      init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": body.editToken };
      return request<{ job: Job; game: GameRecord }>(path(`/games/${enc(id)}/revise`), init, "none");
    },
    async publishGame(id: string, editToken: string): Promise<GameRecord> {
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}/publish`), json("POST", { editToken }), "idempotent")).game;
    },
    async saveControls(id: string, editToken: string, controls: ControlsSpec): Promise<GameRecord> {
      const body: SaveControlsRequest = { controls };
      const init = json("POST", body);
      init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": editToken };
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}/controls`), init, "unprocessed-only")).game;
    },
    async sendFeedback(id: string, body: SendFeedbackRequest): Promise<void> {
      await request<{ ok: true }>(path(`/games/${enc(id)}/feedback`), json("POST", body), "unprocessed-only");
    },
    async listFeedback(key: string): Promise<FeedbackListItem[]> {
      const init = json("GET");
      init.headers = { ...(init.headers as Record<string, string>), "x-feedback-key": key };
      return (await request<{ feedback: FeedbackListItem[] }>(path("/feedback"), init, "idempotent")).feedback;
    },
    async listPlayData(key?: string): Promise<PlayDataListResponse> {
      return request<PlayDataListResponse>(path("/play-data"), keyed(key), "idempotent");
    },
    async getPlayData(id: string, key?: string): Promise<PlayDataGameResponse> {
      return request<PlayDataGameResponse>(path(`/play-data/${enc(id)}`), keyed(key), "idempotent");
    },
    async listGames(limit = 24): Promise<GameRecord[]> {
      return (await request<{ games: GameRecord[] }>(path(`/games?limit=${limit}`), json("GET"), "idempotent")).games;
    },
    async getBundle(specUrl: string): Promise<GameBundle> {
      return request<GameBundle>(specUrl, { method: "GET", headers: { accept: "application/json" } }, "idempotent");
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

export const api: ApiClient = createApiClient();
