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
  const s = statusOf(err);
  if (s !== undefined) return s === 408 || s === 409 || s === 429 || s >= 500;
  const name = (err as Error)?.name ?? "";
  const msg = String((err as Error)?.message ?? "");
  return /APIConnection|Timeout|FetchError/i.test(name) || /ECONNRESET|ETIMEDOUT|socket hang up|network/i.test(msg);
}

/** Run fn, and on a retryable failure wait (with jitter) and run it once more. */
export async function retryOnce<T>(
  fn: (attempt: number) => Promise<T>,
  clock: Clock,
  opts: { baseMs?: number; canRetry?: () => boolean } = {},
): Promise<T> {
  try {
    return await fn(0);
  } catch (err) {
    if (!isRetryable(err) || (opts.canRetry && !opts.canRetry())) throw err;
    const retryAfter = Number((err as { headers?: Record<string, string> })?.headers?.["retry-after"]);
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 8000) : (opts.baseMs ?? 1500) * (1 + Math.random());
    await clock.sleep(wait);
    return fn(1);
  }
}
