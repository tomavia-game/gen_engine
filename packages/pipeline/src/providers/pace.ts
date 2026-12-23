export interface PaceSample {
  tokens: number;
  ms: number;
}

export interface PaceOptions {
  tunedTokS: number;
  assumedTokS: number;
  minTokens?: number;
  window?: number;
  maxFactor?: number;
}

export interface PaceSnapshot {
  samples: PaceSample[];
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

  record(s: PaceSample): void {
    if (!(s.tokens >= this.minTokens) || !(s.ms > 0)) return;
    this.samples.push({ tokens: s.tokens, ms: s.ms });
    if (this.samples.length > this.window) this.samples.shift();
    this.changed();
  }

  timedOut(tokens: number, ms: number): void {
    if (!(tokens > 0) || !(ms > 0)) return;
    const b = tokens / (ms / 1000);
    if (this.bound === undefined || b < this.bound) {
      this.bound = b;
      this.changed();
    }
  }

  measured(): number | undefined {
    if (!this.samples.length) return undefined;
    const tokens = this.samples.reduce((a, s) => a + s.tokens, 0);
    const ms = this.samples.reduce((a, s) => a + s.ms, 0);
    return tokens / (ms / 1000);
  }

  known(): boolean {
    return this.samples.length > 0 || (this.bound !== undefined && this.bound < this.opts.tunedTokS);
  }

  tokS(): number {
    const m = this.measured();
    if (m !== undefined) return m;
    if (this.bound !== undefined && this.bound < this.opts.tunedTokS) return Math.min(this.bound, this.opts.assumedTokS);
    return this.opts.assumedTokS;
  }

  factor(): number {
    const f = this.opts.tunedTokS / Math.max(1, this.tokS());
    return Math.min(this.maxFactor, Math.max(1, f));
  }

  stretch(): number {
    return this.known() ? this.peak : this.factor();
  }

  snapshot(): PaceSnapshot {
    return { samples: this.samples.map((s) => ({ ...s })), ...(this.bound !== undefined ? { boundTokS: this.bound } : {}) };
  }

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

export function openCallsFor(factor: number, profileMax: number, cap?: number): number {
  const byPace = factor <= 1.3 ? profileMax : factor <= 2 ? Math.min(profileMax, 4) : factor <= 3 ? Math.min(profileMax, 3) : Math.min(profileMax, 2);
  return Math.max(1, cap !== undefined && cap >= 1 ? Math.min(byPace, Math.floor(cap)) : byPace);
}
