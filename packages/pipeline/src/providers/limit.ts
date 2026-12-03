import type { Clock } from "../util/clock";
import { statusOf } from "../util/retry";

/** At most `max` calls at once; the rest wait their turn in order. */
export class Semaphore {
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  constructor(readonly max: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.max) await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.active++;
    try {
      return await fn();
    } finally {
      // The slot passes straight to the next waiter, so `active` only drops when nobody waits.
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }

  get queued(): number {
    return this.waiting.length;
  }
}

/** SubQ's answer when the account already has as many requests open as it allows (a 429 that no work was done for). */
export function isConcurrencyLimit(err: unknown): boolean {
  return statusOf(err) === 429 && /concurrent requests? limit/i.test(String((err as Error)?.message ?? ""));
}

/**
 * Run fn; while the provider says too many requests are open (other jobs on the same account), wait with
 * growing pauses and try again, as long as `canWait` agrees and at most `attempts` times. Any other error,
 * and the last 429, go to the caller (and through the model layer's own single retry).
 */
export async function waitForCapacity<T>(fn: () => Promise<T>, clock: Clock, opts: { attempts: number; baseMs: number; canWait?: () => boolean }): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (!isConcurrencyLimit(err) || i >= opts.attempts || (opts.canWait && !opts.canWait())) throw err;
      await clock.sleep(opts.baseMs * 2 ** i);
    }
  }
}
