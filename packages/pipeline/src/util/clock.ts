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

/**
 * A live stretch of the deadline and the call caps, read every time they are asked for: a slow
 * provider's measured pace (providers/pace.ts) lengthens what is left of the run as it is learned.
 * Both factors are at least 1. `maxTotalMs` is the most the stretched deadline may reach (the
 * worker's wall less what runs after the deadline); it never shortens the unstretched one.
 */
export interface Stretch {
  call(): number;
  deadline(): number;
  maxTotalMs?: number;
}

export class Deadline {
  readonly start: number;
  /**
   * `callScale` stretches every call's own cap (not the deadline): the one seam through which a
   * slower provider profile (providers/subq.ts) lengthens stage time caps. 1 for every default model.
   * `stretch` multiplies both live; absent (every default model) the deadline is exactly `baseMs`.
   */
  constructor(
    readonly clock: Clock,
    readonly baseMs: number,
    readonly baseCallScale = 1,
    readonly stretch?: Stretch,
  ) {
    this.start = clock.now();
  }
  get totalMs(): number {
    if (!this.stretch) return this.baseMs;
    const stretched = this.baseMs * Math.max(1, this.stretch.deadline());
    return Math.round(Math.max(this.baseMs, Math.min(stretched, this.stretch.maxTotalMs ?? Infinity)));
  }
  get callScale(): number {
    return this.baseCallScale * (this.stretch ? Math.max(1, this.stretch.call()) : 1);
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
