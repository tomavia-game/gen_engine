import type { Clock } from "./clock";

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms} ms`);
    this.name = "TimeoutError";
  }
}

/** Raised when a model declines on policy grounds. Never retried. */
export class RefusalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefusalError";
  }
}

/** Schema rejected by the provider's strict mode. Triggers the instructed-JSON fallback. */
export class SchemaRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchemaRejectedError";
  }
}

export function withTimeout<T>(p: Promise<T>, ms: number, label: string, onTimeout?: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const t = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout?.();
      reject(new TimeoutError(label, ms));
    }, ms);
  });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** HTTP status from either SDK's error objects, if any. */
export function statusOf(err: unknown): number | undefined {
  const s = (err as { status?: unknown })?.status;
  return typeof s === "number" ? s : undefined;
}

/** Rate limits, server errors, timeouts and dropped connections are worth one more try. */
export function isRetryable(err: unknown): boolean {
  if (err instanceof RefusalError || err instanceof SchemaRejectedError) return false;
  if (err instanceof TimeoutError) return true;
  // A provider marks a reply it could not use (cut off, not JSON) when another try is worth it (providers/subq.ts).
  if ((err as { retryable?: unknown })?.retryable === true) return true;
  const s = statusOf(err);
  if (s !== undefined) return s === 408 || s === 409 || s === 429 || s >= 500;
  const name = (err as Error)?.name ?? "";
  const msg = String((err as Error)?.message ?? "");
  return /APIConnection|Timeout|FetchError/i.test(name) || /ECONNRESET|ETIMEDOUT|socket hang up|network/i.test(msg);
}

/** A dropped connection, as opposed to an answer from the server (which has a status). */
export function isConnectionError(err: unknown): boolean {
  if (statusOf(err) !== undefined || err instanceof TimeoutError) return false;
  const name = (err as Error)?.name ?? "";
  const msg = String((err as Error)?.message ?? "");
  return /APIConnectionError|FetchError/i.test(name) || /ECONNRESET|EPIPE|socket hang up|Connection error/i.test(msg);
}

/** A connection that failed this fast did no work: the request never reached the model. */
export const INSTANT_FAILURE_MS = 2000;

/**
 * Run fn, and on a retryable failure wait (with jitter) and run it once more.
 *
 * `canRetry` lets the caller refuse a retry it cannot afford (the deadline). A connection
 * that fails at once is retried whatever it says: the usual cause is a keep-alive socket the
 * server closed while this process was busy playing the game for a minute, the retry costs no
 * time, and without it the first call after verification (the content review, a text repair)
 * fails every time the run is behind schedule.
 */
export async function retryOnce<T>(
  fn: (attempt: number) => Promise<T>,
  clock: Clock,
  opts: { baseMs?: number; canRetry?: () => boolean } = {},
): Promise<T> {
  const t0 = clock.now();
  try {
    return await fn(0);
  } catch (err) {
    if (!isRetryable(err)) throw err;
    const instant = isConnectionError(err) && clock.now() - t0 < INSTANT_FAILURE_MS;
    if (!instant && opts.canRetry && !opts.canRetry()) throw err;
    const retryAfter = Number((err as { headers?: Record<string, string> })?.headers?.["retry-after"]);
    const wait = instant ? 200 : Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : (opts.baseMs ?? 1500) * (1 + Math.random());
    await clock.sleep(wait);
    return fn(1);
  }
}
