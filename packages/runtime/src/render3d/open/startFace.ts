import type { Area, SimState } from "@gen/spec";
import { beaconGoal } from "./flesh/clarityPlan";

const STILL = 1;

export class StartFace {
  private from: { x: number; y: number } | null = null;
  private over = false;

  step(state: SimState, area: Pick<Area, "id">, at: { x: number; y: number }, touched: boolean): { x: number; y: number } | null {
    if (this.over) return null;
    const waiting = state.mode === "title" || state.mode === "intro";
    if (!this.from) {
      if (!waiting && state.tick > 60) this.over = true;
      this.from = { x: at.x, y: at.y };
    }
    if (touched || Math.hypot(at.x - this.from.x, at.y - this.from.y) > STILL) this.over = true;
    if (this.over || waiting || !state.guide) return null;
    this.over = true;
    return beaconGoal(state, area);
  }
}
