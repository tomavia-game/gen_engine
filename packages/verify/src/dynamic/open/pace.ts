import { Button, Flag, NEEDS, type GameSpec, type SimState } from "@gen/spec";

export interface StageTime {
  stage: number;
  type: string;
  seconds: number;
  drive: number;
  fight: number;
  presses: number;
  work: number;
  workPresses: number;
  starts: number;
  timer: number;
  used: number;
  texts: string[];
}

export interface HungerTrace {
  start: number;
  end: number;
  eaten: number;
  held: number;
}

const MAX_TEXTS = 6;
const WORK_TICKS = 30;
const NEAR = 7;

export class PaceLog {
  readonly stages: StageTime[] = [];
  hunger: HungerTrace | null = null;
  private cur: StageTime | null = null;
  private lastLeft = -1;
  private fighting = false;
  private lastHunger = -1;
  private lastAct = -1e9;
  private moving = false;

  constructor(readonly spec: GameSpec, readonly quest: string) {}

  tick(st: SimState, driving: boolean, pressed: number, moving: boolean): void {
    if (!this.quest) return;
    const q = st.quests.find((x) => x.id === this.quest);
    if (!q || q.state === "done") {
      this.close();
      return;
    }
    const stage = q.state === "active" ? q.stage : -1;
    if (!this.cur || this.cur.stage !== stage) {
      this.close();
      const type = stage >= 0 ? this.spec.quests.find((x) => x.id === this.quest)?.stages[stage]?.objective.type ?? "" : "";
      this.cur = { stage, type, seconds: 0, drive: 0, fight: 0, presses: 0, work: 0, workPresses: 0, starts: 0, timer: 0, used: 0, texts: [] };
      this.lastLeft = -1;
    }
    const c = this.cur;
    const dt = 1 / 60;
    c.seconds += dt;
    if (driving) c.drive += dt;
    if ((st.tick & 7) === 0) this.fighting = danger(st);
    if (moving && !this.moving && !driving && !this.fighting) c.starts++;
    this.moving = moving;
    const acts = pressed & (Button.Attack | Button.Secondary | Button.Special);
    if (this.fighting) {
      c.fight += dt;
      if (acts) c.presses++;
    } else if (!driving) {
      if (acts || pressed & Button.Interact) this.lastAct = st.tick;
      if (st.tick - this.lastAct < WORK_TICKS) {
        c.work += dt;
        if (acts) c.workPresses++;
      }
    }
    const left = q.timeLeft ?? -1;
    if (left >= 0) {
      if (left > this.lastLeft + 0.5) {
        c.timer = Math.max(c.timer, left);
        c.used = 0;
      } else if (this.lastLeft >= 0) c.used += this.lastLeft - left;
      this.lastLeft = left;
    }
    if ((st.tick & 15) === 0 && st.guide && c.texts.length < MAX_TEXTS) {
      const g = st.guide;
      const text = [g.instruction, g.reason ?? "", g.how ?? ""].join("\n");
      if (text && !c.texts.includes(text)) c.texts.push(text);
    }
    const h = st.open?.needs?.hunger;
    if (h !== undefined) {
      if (!this.hunger) this.hunger = { start: h, end: h, eaten: 0, held: 0 };
      if (this.lastHunger >= 0 && h > this.lastHunger + 1e-6) this.hunger.eaten += h - this.lastHunger;
      this.hunger.end = h;
      this.lastHunger = h;
    }
  }

  finish(spec: GameSpec, st: SimState): void {
    this.close();
    if (this.hunger) this.hunger.held = foodHeld(spec, st.player.inventory);
  }

  private close(): void {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    c.seconds = r1(c.seconds);
    c.drive = r1(c.drive);
    c.fight = r1(c.fight);
    c.work = r1(c.work);
    c.timer = r1(c.timer);
    c.used = r1(c.used);
    this.stages.push(c);
  }
}

export function foodHeld(spec: GameSpec, inv: Record<string, number>): number {
  let bars = 0;
  for (const it of spec.items) {
    if (it.kind !== "food" || !(inv[it.id] ?? 0)) continue;
    bars += (inv[it.id] ?? 0) * NEEDS.food[Math.max(1, Math.min(5, it.n || 1)) - 1]!;
  }
  return bars;
}

function danger(st: SimState): boolean {
  if (st.boss) return true;
  const me = st.entities.find((e) => e.kind === "player");
  if (!me) return false;
  return st.entities.some((e) => (e.kind === "enemy" || e.kind === "boss") && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && !(e.flags & Flag.Hidden) && Math.abs(e.x - me.x) < NEAR && Math.abs(e.y - me.y) < NEAR);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
