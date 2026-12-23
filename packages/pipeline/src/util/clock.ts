export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export interface Stretch {
  call(): number;
  deadline(): number;
  maxTotalMs?: number;
}

export class Deadline {
  readonly start: number;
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
  has(ms: number): boolean {
    return this.remaining() >= ms;
  }
  callTimeout(capMs: number, marginMs = 3000): number {
    return Math.max(5000, Math.min(capMs * this.callScale, this.remaining() - marginMs));
  }
}
