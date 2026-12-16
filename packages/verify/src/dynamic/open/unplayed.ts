/**
 * Stages that were never played (study round A, finding 1): a mission stage that began and
 * passed inside one simulation step was not seen active after any step, so the player never
 * had a moment to play it (a talk to someone talked to before, a place seen before, an escape
 * with nobody in pursuit). The bot watches the quest it plays after every step it takes; the
 * open playtest reports what it saw as `playtest.open_stage_unplayed`.
 */
import type { GameSpec, SimState } from "@gen/spec";

/**
 * A race the bot finishes sooner than this after it begins is not a race (#248): the shortest route a race may
 * have (`MISSION.raceMinRoute`) takes the fastest vehicle longer. Reported as `playtest.open_race_short`.
 */
export const RACE_MIN_SECONDS = 5;

export class StageWatch {
  /** The stage last seen active; -1 none (not taken, or abandoned), the stage count once done. */
  private cur: number;
  private readonly count: number;
  private readonly out = new Set<number>();
  /** Simulation ticks each stage was seen active for (a stage already under way when the watch began is not timed). */
  private readonly ticks = new Map<number, number>();
  private readonly passed = new Set<number>();
  private lastTick: number;
  private untimed: number;

  constructor(spec: GameSpec, readonly quest: string, state: SimState) {
    this.count = spec.quests.find((q) => q.id === quest)?.stages.length ?? 0;
    const v = state.quests.find((q) => q.id === quest);
    // What was before the watch began (a state injected at a later stage) is not this run's to judge.
    this.cur = !v ? -1 : v.state === "active" ? v.stage : v.state === "done" ? this.count : -1;
    this.untimed = this.cur;
    this.lastTick = state.tick ?? 0;
  }

  /** After every step. */
  observe(state: SimState): void {
    const v = state.quests.find((q) => q.id === this.quest);
    const dt = (state.tick ?? 0) - this.lastTick;
    this.lastTick = state.tick ?? 0;
    if (!v) return;
    // The step just taken was spent on the stage seen before it.
    if (this.cur >= 0 && this.cur < this.count) this.ticks.set(this.cur, (this.ticks.get(this.cur) ?? 0) + Math.max(0, dt));
    if (v.state === "inactive") {
      this.cur = -1;
      return;
    }
    const at = v.state === "done" ? this.count : v.stage;
    if (at === this.cur) return;
    // Stages between the last one seen and this one began and ended within one step.
    for (let k = this.cur + 1; k < at; k++) this.out.add(k);
    for (let k = Math.max(0, this.cur); k < at; k++) this.passed.add(k);
    this.cur = at;
  }

  /** Stage indexes (0-based) that were never seen active, in order. */
  unplayed(): number[] {
    return [...this.out].sort((a, b) => a - b);
  }

  /**
   * Stages (0-based) that passed after being active for fewer than `ticks` simulation ticks in all, the ones never
   * seen active included. A stage already under way when the watch began is left out: its start was not seen.
   */
  brief(ticks: number): number[] {
    return [...this.passed].filter((k) => k !== this.untimed && (this.ticks.get(k) ?? 0) < ticks).sort((a, b) => a - b);
  }
}
