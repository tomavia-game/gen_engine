/**
 * Side-chain ducking for one big moment (the vehicle blast): every other effect goes
 * through a bus whose gain dips by a few dB and comes back, while the ducking sound
 * bypasses it. Works on the AudioParam methods only, so it is tested with a recorder.
 */

/** The AudioParam methods the ducker uses. */
export interface DuckParam {
  cancelScheduledValues(t: number): unknown;
  setTargetAtTime(v: number, t: number, tc: number): unknown;
}

/** Time constants: a fast dip that does not click, a gentler release. */
export const DUCK_ATTACK = 0.01;
export const DUCK_RELEASE = 0.08;

export const dbToGain = (db: number) => Math.pow(10, db / 20);

export class Ducker {
  /** Audio time until which a duck is holding; a later, overlapping duck extends it. */
  private until = -Infinity;
  private depth = 1;

  constructor(private param: DuckParam) {}

  /** Duck by `db` (negative) from `at` for `s` seconds. */
  duck(at: number, db: number, s: number): void {
    const g = dbToGain(Math.min(0, db));
    // A duck already holding keeps the deeper of the two levels.
    const level = at < this.until ? Math.min(g, this.depth) : g;
    this.depth = level;
    this.until = Math.max(this.until, at + s);
    this.param.cancelScheduledValues(at);
    this.param.setTargetAtTime(level, at, DUCK_ATTACK);
    this.param.setTargetAtTime(1, this.until, DUCK_RELEASE);
  }
}
