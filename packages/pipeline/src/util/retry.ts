import type { Clock } from "./clock";

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms} ms`);
    this.name = "TimeoutError";
  }
}

export class RefusalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefusalError";
  }
}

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

export function statusOf(err: unknown): number | undefined {
  const s = (err as { status?: unknown })?.status;
  return typeof s === "number" ? s : undefined;
}

export function isRetryable(err: unknown): boolean {
  if (err instanceof RefusalError || err instanceof SchemaRejectedError) return false;
  if (err instanceof TimeoutError) return true;
  if ((err as { retryable?: unknown })?.retryable === true) return true;
  const s = statusOf(err);
  if (s !== undefined) return s === 408 || s === 409 || s === 429 || s >= 500;
  const name = (err as Error)?.name ?? "";
  const msg = String((err as Error)?.message ?? "");
  return /APIConnection|Timeout|FetchError/i.test(name) || /ECONNRESET|ETIMEDOUT|socket hang up|network/i.test(msg);
}

export function isConnectionError(err: unknown): boolean {
  if (statusOf(err) !== undefined || err instanceof TimeoutError) return false;
  const name = (err as Error)?.name ?? "";
  const msg = String((err as Error)?.message ?? "");
  return /APIConnectionError|FetchError/i.test(name) || /ECONNRESET|EPIPE|socket hang up|Connection error/i.test(msg);
}

export const INSTANT_FAILURE_MS = 2000;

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
