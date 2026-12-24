/**
 * Typed client for the gen_engine HTTP API (contract in @gen/spec api.ts).
 *
 * Every screen talks to the server through this module. It turns non-2xx
 * responses into `ApiError` with the server's player-facing message, and
 * retries transient failures (network errors, 408/425/429/5xx) with capped
 * exponential backoff. Calls that are not safe to repeat (creating a job)
 * only retry when the server says it did not process the request.
 */
import type { ApiHealth, ApproveJobRequest, FeedbackListItem, SendFeedbackRequest, CreateJobRequest, GameBundle, GameRecord, Job, ModelChoice, ReviseGameRequest, Shot, ControlsSpec, SaveControlsRequest } from "@gen/spec";
import type { ErrorCode } from "@gen/server/errors";
import { getAccessCode } from "./creator";
import { offeredModels } from "./models";

export class ApiError extends Error {
  readonly status: number;
  /** True when trying again later may succeed. */
  readonly transient: boolean;
  /** The server's machine code (`code` in the error body), e.g. "revision_limit"; absent when it sent none. */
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

/** Status 0 means the request never got a response (offline, DNS, CORS, aborted by timeout). */
export function isTransientStatus(status: number): boolean {
  return status === 0 || status === 408 || status === 425 || status === 429 || status >= 500;
}

/** Statuses where the server guarantees it did not act on the request, so even a POST may be resent. */
const NOT_PROCESSED = new Set([425, 429, 503]);

type RetryPolicy = "idempotent" | "unprocessed-only" | "none";

export interface ApiClientOptions {
  /** Prefix for API paths. Empty means same origin. */
  base?: string;
  fetch?: typeof fetch;
  /** Extra attempts after the first. */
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

/** Delay before attempt `attempt` (1-based retry index), with full jitter. */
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

  // GET /api/health is read once per client and shared by every caller (the access code
  // field and the model switch). A failed read is forgotten so a later call can try again.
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
    /**
     * Runs intake. The job comes back as `questions`, or `failed` with a player-facing `error` (refusals).
     * `model` is sent only when it is not the default and the server offers it (GET /api/health), so a
     * default job's body is exactly `{ prompt }` (plus the access code when there is one).
     */
    async createJob(prompt: string, accessCode: string = getAccessCode(), model: ModelChoice = "default"): Promise<Job> {
      const body: CreateJobRequest = accessCode ? { prompt, accessCode } : { prompt };
      if (model !== "default" && offeredModels(await health()).includes(model)) body.model = model;
      return (await request<{ job: Job }>(path("/jobs"), json("POST", body), "unprocessed-only")).job;
    },
    /** The server's health body, read once and shared; null when it cannot be read. */
    health,
    /** Whether the site asks for an access code before it makes a game. False when the question cannot be answered. */
    async needsAccessCode(): Promise<boolean> {
      return (await health())?.accessCode === true;
    },
    /** Model choices this server offers beside the default. Empty when only the default (or health cannot be read). */
    async offeredModels(): Promise<ModelChoice[]> {
      return offeredModels(await health());
    },
    /** `mature: true` is the creator's 18+ confirmation; the server honours it only when intake found mature themes. */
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
    /**
     * Answers the plan of a job waiting in review (needs the edit token from start). Without
     * `changes` the plan is built; with them it is revised. A refused change is an ApiError
     * with status 422 and the reason as its message.
     */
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
    /** Tells the server this browser has loaded the draft and is rendering, so it waits up to SHOTS_LIMITS.slowWaitMs. No body. */
    async postShotsStarted(id: string): Promise<Job> {
      return (await request<{ job: Job }>(path(`/jobs/${enc(id)}/shots/started`), json("POST"), "idempotent")).job;
    },
    /**
     * With the edit token (sent as `x-edit-token`, never in the URL) the record carries the
     * creator's `revisions`; without it the record is the public one.
     */
    async getGame(id: string, opts: { editToken?: string } = {}): Promise<GameRecord> {
      const init = json("GET");
      if (opts.editToken) init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": opts.editToken };
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}`), init, "idempotent")).game;
    },
    /**
     * Asks for a revision of a finished game (revision.ts). Answers with the revision job
     * (poll it with getJob) and the game. Never resent on its own: a 409, 422, 429 or 503
     * is an ApiError with the server's plain message, shown next to the request box.
     */
    async reviseGame(id: string, body: ReviseGameRequest): Promise<{ job: Job; game: GameRecord }> {
      // The token goes in the x-edit-token header as well as the body, so the server can later read it from the
      // header only (as the controls route does) without breaking pages already open (docs/feedback/streams/e-revise.md).
      const init = json("POST", body);
      init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": body.editToken };
      return request<{ job: Job; game: GameRecord }>(path(`/games/${enc(id)}/revise`), init, "none");
    },
    /** Only for a draft made before every finished game was published automatically (version 0). */
    async publishGame(id: string, editToken: string): Promise<GameRecord> {
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}/publish`), json("POST", { editToken }), "idempotent")).game;
    },
    /**
     * The creator saves bindings as the game's own (POST /api/games/:id/controls). A
     * published game gets a new version; a draft stays a draft. An empty object puts back
     * the usual controls. Errors carry the server's plain message.
     */
    async saveControls(id: string, editToken: string, controls: ControlsSpec): Promise<GameRecord> {
      // The token goes in the x-edit-token header only; the server ignores one in the body.
      const body: SaveControlsRequest = { controls };
      const init = json("POST", body);
      init.headers = { ...(init.headers as Record<string, string>), "x-edit-token": editToken };
      return (await request<{ game: GameRecord }>(path(`/games/${enc(id)}/controls`), init, "unprocessed-only")).game;
    },
    /** A player's feedback on a game. Not repeated on failure, so it is never stored twice. */
    async sendFeedback(id: string, body: SendFeedbackRequest): Promise<void> {
      await request<{ ok: true }>(path(`/games/${enc(id)}/feedback`), json("POST", body), "unprocessed-only");
    },
    /** The operator's list of every piece of feedback, newest first. */
    async listFeedback(key: string): Promise<FeedbackListItem[]> {
      const init = json("GET");
      init.headers = { ...(init.headers as Record<string, string>), "x-feedback-key": key };
      return (await request<{ feedback: FeedbackListItem[] }>(path("/feedback"), init, "idempotent")).feedback;
    },
    async listGames(limit = 24): Promise<GameRecord[]> {
      return (await request<{ games: GameRecord[] }>(path(`/games?limit=${limit}`), json("GET"), "idempotent")).games;
    },
    /** The bundle lives on the CDN at `specUrl` (absolute, or relative in local mode). */
    async getBundle(specUrl: string): Promise<GameBundle> {
      return request<GameBundle>(specUrl, { method: "GET", headers: { accept: "application/json" } }, "idempotent");
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** Shared browser client: same origin, so the Vercel rewrite or the in-process route serves it. */
export const api: ApiClient = createApiClient();
