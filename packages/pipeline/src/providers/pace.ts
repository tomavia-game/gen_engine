/**
 * A slow provider's pace, measured inside one job (docs/PIPELINE.md, "Provider specifics").
 *
 * Savant's throughput moves from day to day (120 to 170 output tokens a second when its profile
 * was tuned on 2026-12-03, 45 to 55 on 2026-12-14), so fixed time caps are either too tight on a
 * slow day or wasteful on a fast one. The model layer records each finished call's output tokens
 * (thinking included) and seconds here; the run's Deadline and the router read `factor()`: how
 * much slower than the tuned pace the provider is running, never below 1 (a fast day keeps the
 * profile's caps exactly) and never above `maxFactor`.
 *
 * Nothing here reads the clock: callers pass the milliseconds they measured.
 */
export interface PaceSample {
  tokens: number;
  ms: number;
}

export interface PaceOptions {
  /** Output tokens a second the provider's profile was tuned at. */
  tunedTokS: number;
  /** Assumed until a call has been measured: slow, so the first calls are not cut off. */
  assumedTokS: number;
  /** Replies smaller than this are ignored: their time is mostly latency, not writing. */
  minTokens?: number;
  /** How many of the latest calls the running figure is taken over. */
  window?: number;
  /** The most the caps and the deadline stretch, whatever the measurement. */
  maxFactor?: number;
}

/** What a job knows of the pace, carried from intake to the run in the opaque intake state. */
export interface PaceSnapshot {
  samples: PaceSample[];
  /** The fastest the provider can have been: a call that timed out before finishing its expected output. */
  boundTokS?: number;
}

export class Pace {
  private samples: PaceSample[] = [];
  private bound: number | undefined;
  private peak = 1;
  private readonly listeners: (() => void)[] = [];
  readonly minTokens: number;
  readonly window: number;
  readonly maxFactor: number;

  constructor(readonly opts: PaceOptions) {
    this.minTokens = opts.minTokens ?? 500;
    this.window = opts.window ?? 5;
    this.maxFactor = opts.maxFactor ?? 4;
  }

  /** A finished call. Tiny replies and nonsense are ignored. */
  record(s: PaceSample): void {
    if (!(s.tokens >= this.minTokens) || !(s.ms > 0)) return;
    this.samples.push({ tokens: s.tokens, ms: s.ms });
    if (this.samples.length > this.window) this.samples.shift();
    this.changed();
  }

  /**
   * A call that ran out of time after `ms` without finishing output expected to be about `tokens`:
   * the provider wrote fewer than `tokens` in that time, so its pace is at most tokens/seconds.
   */
  timedOut(tokens: number, ms: number): void {
    if (!(tokens > 0) || !(ms > 0)) return;
    const b = tokens / (ms / 1000);
    if (this.bound === undefined || b < this.bound) {
      this.bound = b;
      this.changed();
    }
  }

  /** Measured output tokens a second: total tokens over total seconds of the latest calls (one odd call moves it little). */
  measured(): number | undefined {
    if (!this.samples.length) return undefined;
    const tokens = this.samples.reduce((a, s) => a + s.tokens, 0);
    const ms = this.samples.reduce((a, s) => a + s.ms, 0);
    return tokens / (ms / 1000);
  }

  /** True once something real is known: a measured call, or a timeout that bounds the pace below the tuned one. */
  known(): boolean {
    return this.samples.length > 0 || (this.bound !== undefined && this.bound < this.opts.tunedTokS);
  }

  /** The pace the job plans with: measured, else the timeout bound when it is below the tuned pace, else the assumed one. */
  tokS(): number {
    const m = this.measured();
    // A measured call is better evidence than a timeout against a guessed output size.
    if (m !== undefined) return m;
    if (this.bound !== undefined && this.bound < this.opts.tunedTokS) return Math.min(this.bound, this.opts.assumedTokS);
    return this.opts.assumedTokS;
  }

  /** How much slower than tuned: 1 at the tuned pace or faster, at most `maxFactor`. */
  factor(): number {
    const f = this.opts.tunedTokS / Math.max(1, this.tokS());
    return Math.min(this.maxFactor, Math.max(1, f));
  }

  /**
   * The stretch for the deadline and the caps: the assumed factor until something is known, then the
   * largest measured factor so far. It never shrinks once measured. Savant's calls are not steady (on
   * 2026-12-14 one job's calls ran at 48 to 57 and at 135 to 140 tokens a second), so a few fast calls
   * lift the running figure. A deadline that followed it back down fell below the time already spent
   * and cut every later stage. A longer deadline only lets work that is still running finish.
   */
  stretch(): number {
    return this.known() ? this.peak : this.factor();
  }

  snapshot(): PaceSnapshot {
    return { samples: this.samples.map((s) => ({ ...s })), ...(this.bound !== undefined ? { boundTokS: this.bound } : {}) };
  }

  /** Seed from what intake measured (a separate request, sometimes a separate machine). */
  seed(s: PaceSnapshot | undefined): void {
    if (!s) return;
    for (const x of Array.isArray(s.samples) ? s.samples : []) if (x && typeof x.tokens === "number" && typeof x.ms === "number") this.record(x);
    if (typeof s.boundTokS === "number" && s.boundTokS > 0) this.timedOut(s.boundTokS, 1000);
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private changed(): void {
    if (this.known()) this.peak = Math.max(this.peak, this.factor());
    for (const fn of this.listeners) fn();
  }
}

/**
 * Calls one job keeps open on the provider at a given factor: the profile's number at the tuned
 * pace, fewer as it slows, so two slow jobs on one account (about seven open per model) do not
 * starve each other. `cap` (SUBQ_MAX_OPEN) lowers it further and never raises it.
 */
export function openCallsFor(factor: number, profileMax: number, cap?: number): number {
  const byPace = factor <= 1.3 ? profileMax : factor <= 2 ? Math.min(profileMax, 4) : factor <= 3 ? Math.min(profileMax, 3) : Math.min(profileMax, 2);
  return Math.max(1, cap !== undefined && cap >= 1 ? Math.min(byPace, Math.floor(cap)) : byPace);
}
