/**
 * Time keeping for the overall deadline. Injectable so tests can drive a fake
 * clock and assert what the pipeline skips when it is behind.
 */
export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export class Deadline {
  readonly start: number;
  /**
   * `callScale` stretches every call's own cap (not the deadline): the one seam through which a
   * slower provider profile (providers/subq.ts) lengthens stage time caps. 1 for every default model.
   */
  constructor(
    readonly clock: Clock,
    readonly totalMs: number,
    readonly callScale = 1,
  ) {
    this.start = clock.now();
  }
  elapsed(): number {
    return this.clock.now() - this.start;
  }
  remaining(): number {
    return Math.max(0, this.totalMs - this.elapsed());
  }
  /** True when at least `ms` remain. Used to decide whether optional work fits. */
  has(ms: number): boolean {
    return this.remaining() >= ms;
  }
  /** Timeout for one call: its own cap, never past the deadline (minus a safety margin). */
  callTimeout(capMs: number, marginMs = 3000): number {
    return Math.max(5000, Math.min(capMs * this.callScale, this.remaining() - marginMs));
  }
}
