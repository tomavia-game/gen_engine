/**
 * Fixed-step clock for the player shell. The sim always advances in exact
 * 1/60 s ticks; real time accumulates and is spent in whole ticks, with a cap
 * so a slow frame (tab switch, GC pause) cannot snowball into a spiral of
 * catch-up work. The remainder becomes the render interpolation alpha.
 */
import { DT } from "@gen/spec";

export class FixedStep {
  private acc = 0;
  /** Ticks dropped because a frame needed more than the cap. */
  dropped = 0;

  constructor(readonly maxStepsPerFrame = 5, readonly dt = DT) {}

  /**
   * Feed real elapsed seconds. Returns how many ticks to run now and the
   * interpolation alpha (0..1) for rendering after them.
   */
  advance(realDt: number, timeScale = 1): { steps: number; alpha: number } {
    this.acc += Math.max(0, Math.min(0.25, realDt)) * timeScale;
    let steps = Math.floor(this.acc / this.dt);
    if (steps > this.maxStepsPerFrame) {
      this.dropped += steps - this.maxStepsPerFrame;
      steps = this.maxStepsPerFrame;
      this.acc = this.dt * 0.5;
    } else this.acc -= steps * this.dt;
    return { steps, alpha: Math.max(0, Math.min(1, this.acc / this.dt)) };
  }

  reset(): void {
    this.acc = 0;
  }
}
