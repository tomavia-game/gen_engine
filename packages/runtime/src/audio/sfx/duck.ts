export interface DuckParam {
  cancelScheduledValues(t: number): unknown;
  setTargetAtTime(v: number, t: number, tc: number): unknown;
}

export const DUCK_ATTACK = 0.01;
export const DUCK_RELEASE = 0.08;

export const dbToGain = (db: number) => Math.pow(10, db / 20);

export class Ducker {
  private until = -Infinity;
  private depth = 1;

  constructor(private param: DuckParam) {}

  duck(at: number, db: number, s: number): void {
    const g = dbToGain(Math.min(0, db));
    const level = at < this.until ? Math.min(g, this.depth) : g;
    this.depth = level;
    this.until = Math.max(this.until, at + s);
    this.param.cancelScheduledValues(at);
    this.param.setTargetAtTime(level, at, DUCK_ATTACK);
    this.param.setTargetAtTime(1, this.until, DUCK_RELEASE);
  }
}
