import type { GameSpec, SimState } from "@gen/spec";

export const RACE_MIN_SECONDS = 5;

export class StageWatch {
  private cur: number;
  private readonly count: number;
  private readonly out = new Set<number>();
  private readonly ticks = new Map<number, number>();
  private readonly passed = new Set<number>();
  private lastTick: number;
  private untimed: number;

  constructor(spec: GameSpec, readonly quest: string, state: SimState) {
    this.count = spec.quests.find((q) => q.id === quest)?.stages.length ?? 0;
    const v = state.quests.find((q) => q.id === quest);
    this.cur = !v ? -1 : v.state === "active" ? v.stage : v.state === "done" ? this.count : -1;
    this.untimed = this.cur;
    this.lastTick = state.tick ?? 0;
  }

  observe(state: SimState): void {
    const v = state.quests.find((q) => q.id === this.quest);
    const dt = (state.tick ?? 0) - this.lastTick;
    this.lastTick = state.tick ?? 0;
    if (!v) return;
    if (this.cur >= 0 && this.cur < this.count) this.ticks.set(this.cur, (this.ticks.get(this.cur) ?? 0) + Math.max(0, dt));
    if (v.state === "inactive") {
      this.cur = -1;
      return;
    }
    const at = v.state === "done" ? this.count : v.stage;
    if (at === this.cur) return;
    for (let k = this.cur + 1; k < at; k++) this.out.add(k);
    for (let k = Math.max(0, this.cur); k < at; k++) this.passed.add(k);
    this.cur = at;
  }

  unplayed(): number[] {
    return [...this.out].sort((a, b) => a - b);
  }

  brief(ticks: number): number[] {
    return [...this.passed].filter((k) => k !== this.untimed && (this.ticks.get(k) ?? 0) < ticks).sort((a, b) => a - b);
  }
}
