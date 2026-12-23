import type { Clock } from "../util/clock";
import { statusOf } from "../util/retry";

export class Semaphore {
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  constructor(private limit: number) {}

  get max(): number {
    return this.limit;
  }

  setMax(n: number): void {
    this.limit = Math.max(1, Math.floor(n));
    this.pump();
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active < this.limit && !this.waiting.length) this.active++;
    else await new Promise<void>((resolve) => this.waiting.push(resolve));
    try {
      return await fn();
    } finally {
      this.active--;
      this.pump();
    }
  }

  private pump(): void {
    while (this.active < this.limit && this.waiting.length) {
      this.active++;
      this.waiting.shift()!();
    }
  }

  get queued(): number {
    return this.waiting.length;
  }

  get open(): number {
    return this.active;
  }
}

export function isConcurrencyLimit(err: unknown): boolean {
  return statusOf(err) === 429 && /concurrent requests? limit/i.test(String((err as Error)?.message ?? ""));
}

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
