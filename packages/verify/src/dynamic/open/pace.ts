/**
 * Where a mission run's time went, stage by stage (stream G, docs/feedback/streams/g-difficulty.md).
 *
 * The human pass for open worlds (human.ts) does not replay every mission with a person at the
 * controls: it takes the seconds the bot needed per stage and scales each kind of time (travel on
 * foot, driving, fighting, reading) by how much slower a person of the difficulty's profile is. This
 * log is what it scales. It only reads the sim; a run with or without it plays the same.
 */
import { Button, Flag, NEEDS, type GameSpec, type SimState } from "@gen/spec";

/** One stage of one mission as the bot played it (the last attempt, when the stage was retried). */
export interface StageTime {
  /** Zero-based stage; -1 is the walk to the giver before the mission was taken. */
  stage: number;
  /** Objective type of the stage ("" for the walk in). */
  type: string;
  seconds: number;
  /** Seconds at the wheel, and seconds with a boss on or a hostile within a few tiles. */
  drive: number;
  fight: number;
  /** Attack presses the bot made while fighting (its cadence, for the person's rate against it). */
  presses: number;
  /**
   * Seconds of work outside a fight and off the road: mining, chopping, building, smashing (the bot pressed an
   * action within the last half second). Paced by the person's rate of pressing, like fighting.
   */
  work: number;
  /** Action presses the bot made while working (its cadence at work). */
  workPresses: number;
  /** Times the bot set off on foot from standing (each costs a person their reaction to move). */
  starts: number;
  /** Seconds the stage clock gave (its longest reading) and used, 0 when the stage has no clock. */
  timer: number;
  used: number;
  /** Distinct guide texts shown during the stage (what a person reads), at most a few: instruction, reason and how line joined by newlines. */
  texts: string[];
}

/** Hunger over a run: the bar at the start and end, and what eating put back (shares of a full bar). */
export interface HungerTrace {
  start: number;
  end: number;
  eaten: number;
  /** Food held at the end, as shares of a full bar (NEEDS.food by the item's tier). */
  held: number;
}

const MAX_TEXTS = 6;
/** An action pressed within this many ticks makes the moment work, not travel. */
const WORK_TICKS = 30;
/** Hostiles this close count as a fight (tiles), as for the regional bot's sense of danger. */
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

  /** After every committed step: `pressed` is the buttons the bot sent this tick (edges already applied). */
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
      // A retry restarts the clock: the last attempt is the one that counts.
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

  /** Finish the log at the end of a run. */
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

/** Shares of a full hunger bar the food in an inventory puts back. */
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
