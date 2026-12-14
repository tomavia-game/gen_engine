/**
 * Stages that were never played (study round A, finding 1): a mission stage that began and
 * passed inside one simulation step was not seen active after any step, so the player never
 * had a moment to play it (a talk to someone talked to before, a place seen before, an escape
 * with nobody in pursuit). The bot watches the quest it plays after every step it takes; the
 * open playtest reports what it saw as `playtest.open_stage_unplayed`.
 */
import type { GameSpec, SimState } from "@gen/spec";

export class StageWatch {
  /** The stage last seen active; -1 none (not taken, or abandoned), the stage count once done. */
  private cur: number;
  private readonly count: number;
  private readonly out = new Set<number>();

  constructor(spec: GameSpec, readonly quest: string, state: SimState) {
    this.count = spec.quests.find((q) => q.id === quest)?.stages.length ?? 0;
    const v = state.quests.find((q) => q.id === quest);
    // What was before the watch began (a state injected at a later stage) is not this run's to judge.
    this.cur = !v ? -1 : v.state === "active" ? v.stage : v.state === "done" ? this.count : -1;
  }

  /** After every step. */
  observe(state: SimState): void {
    const v = state.quests.find((q) => q.id === this.quest);
    if (!v) return;
    if (v.state === "inactive") {
      this.cur = -1;
      return;
    }
    const at = v.state === "done" ? this.count : v.stage;
    if (at === this.cur) return;
    // Stages between the last one seen and this one began and ended within one step.
    for (let k = this.cur + 1; k < at; k++) this.out.add(k);
    this.cur = at;
  }

  /** Stage indexes (0-based) that were never seen active, in order. */
  unplayed(): number[] {
    return [...this.out].sort((a, b) => a - b);
  }
}
