import { DT } from "@gen/spec";

export class FixedStep {
  private acc = 0;
  dropped = 0;

  constructor(readonly maxStepsPerFrame = 5, readonly dt = DT) {}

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
