import { Button, NO_INPUT, type HumanProfile, type InputFrame } from "@gen/spec";
import { BotRng } from "../skill";

const TICK = 1 / 60;
const ACTIONS = [Button.Jump, Button.Attack, Button.Secondary, Button.Special, Button.Dash, Button.Interact, Button.Item, Button.Power] as const;
const ATTACKS = Button.Attack | Button.Secondary | Button.Special;
const NEIGHBOUR: Record<number, number> = {
  [Button.Jump]: Button.Dash, [Button.Dash]: Button.Jump, [Button.Attack]: Button.Secondary, [Button.Secondary]: Button.Attack,
  [Button.Special]: Button.Attack, [Button.Interact]: Button.Attack, [Button.Item]: Button.Interact,
};
const HISTORY = 32;
export const START_SHARE = 0.5;
export const EDGE = { uptime: 0.6, reaction: 0.3, dodge: 0.5, pressGap: 0.3, moveLatency: 0.6 } as const;
export const OWED = { max: 3, overlap: 0.5 } as const;

export interface HumanTally {
  wrong: number;
  held: number;
  lapses: number;
  readSeconds: number;
  lookSeconds: number;
  wrongWays: number;
  missedJumps: number;
}

export interface Moment {
  hpFrac: number;
  danger: boolean;
  steady: boolean;
  work?: boolean;
}

export class Human {
  readonly rng: BotRng;
  readonly tally: HumanTally = { wrong: 0, held: 0, lapses: 0, readSeconds: 0, lookSeconds: 0, wrongWays: 0, missedJumps: 0 };
  private readonly seen = new Map<string, number>();
  private readonly uses = new Map<number, number>();
  private played = 0;

  private outMove = { x: 0, y: 0 };
  private wantSince = 0;
  private lagMul = 1;
  private wantDir = { x: 0, y: 0 };
  private readonly history: number[] = new Array<number>(HISTORY).fill(0);
  private readonly delay = new Map<number, number>();
  private masked = 0;
  private prevIn = 0;
  private lastAttack = -1e9;
  private lapseUntil = -1;
  private pauseUntil = -1;
  private wrongWayUntil = -1;
  private lookDebt = 0;
  private idle = 0;
  private lastOut: InputFrame = NO_INPUT;

  readonly plain: boolean;

  constructor(readonly profile: HumanProfile, seed: number, opts: { minutesPlayed?: number; plain?: boolean } = {}) {
    this.rng = new BotRng(seed * 104729 + profile.id.length * 31);
    this.played = Math.round((opts.minutesPlayed ?? 0) * 3600);
    this.plain = opts.plain ?? false;
  }

  familiarity(key: string): number {
    const n = this.seen.get(key) ?? 0;
    return 1 - Math.exp(-n / Math.max(0.5, this.profile.learnExposures));
  }

  see(key: string): number {
    const f = this.familiarity(key);
    this.seen.set(key, (this.seen.get(key) ?? 0) + 1);
    return f;
  }

  fighting(ref: string, attempt: string): void {
    if (attempt === this.attempt) return;
    this.attempt = attempt;
    this.foe = `fight:${ref}`;
    this.see(this.foe);
  }
  private attempt = "";
  private foe = "";
  get edge(): number {
    if (!this.foe) return 0;
    const n = Math.max(0, (this.seen.get(this.foe) ?? 1) - 1);
    return 1 - Math.exp(-n / Math.max(0.5, this.profile.learnExposures / 2));
  }

  private readonly dodges = new Set<string>();
  knowsDodge(foe: string, kind: string): boolean {
    return this.dodges.has(`${foe}:${kind}`);
  }
  learnDodge(foe: string, kind: string): void {
    this.dodges.add(`${foe}:${kind}`);
  }

  noticeChance(f: number): number {
    const [a, b] = this.profile.notice;
    return a + (b - a) * f;
  }
  reactionFor(f: number): number {
    const p = this.profile;
    const spread = 0.85 + 0.3 * this.rng.next() + (this.rng.next() < 0.1 ? 0.4 : 0);
    return (p.reaction + p.unfamiliarExtra * (1 - f)) * spread * this.stress * (1 - EDGE.reaction * this.edge);
  }
  dodgeSkill(f: number): number {
    const [a, b] = this.profile.dodgeSkill;
    const base = a + (b - a) * f;
    return (base + (1 - base) * EDGE.dodge * this.edge) / this.stress;
  }

  wrongWayChance(f: number): number {
    const [first, learned] = this.profile.wrongPress;
    return (first + (learned - first) * f) * this.stress;
  }

  readFor(text: string): number {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (!words) return 0;
    return this.profile.readOrient + words / this.profile.readWordsPerSecond;
  }

  pause(seconds: number, kind: "read" | "look" = "read"): void {
    if (seconds <= 0) return;
    this.pending += seconds;
    if (kind === "read") this.tally.readSeconds += seconds;
    else this.tally.lookSeconds += seconds;
  }
  private pending = 0;

  readGuide(instruction: string, reason = "", how = ""): number {
    let secs = 0;
    for (const part of [instruction, reason]) {
      const gist = part.replace(/\d+(\.\d+)?/g, "#").trim();
      if (!gist || this.read.has(gist)) continue;
      this.read.add(gist);
      secs += this.readFor(part);
    }
    if (how.trim() && !this.read.has(`how:${how}`)) {
      this.read.add(`how:${how}`);
      secs += this.readFor(how) - (secs > 0 ? this.profile.readOrient : 0);
    }
    return Math.max(0, secs);
  }
  private readonly read = new Set<string>();

  newPlace(): void {
    this.exploring = true;
    if (this.rng.next() < this.profile.wrongWay) {
      this.wrongWayUntil = this.played + Math.round(this.profile.wrongWaySeconds * 60);
      this.tally.wrongWays++;
    }
  }
  knownPlace(): void {
    this.exploring = false;
  }
  private exploring = false;

  private stress = 1;

  private warm(): number {
    const m = this.played / 3600;
    return 1 + Math.exp(-m / Math.max(0.2, this.profile.warmupMinutes / 2));
  }

  private wrongRate(button: number): number {
    const [first, learned] = this.profile.wrongPress;
    const n = this.uses.get(button) ?? 0;
    return (learned + (first - learned) * Math.pow(0.5, n / Math.max(1, this.profile.practiceUses))) * this.stress;
  }

  private jitter(): number {
    const z = this.rng.next() + this.rng.next() + this.rng.next() - 1.5;
    return Math.max(0, Math.min(HISTORY - 2, Math.round(Math.abs(z) * 2 * this.profile.timingSd * this.stress * 60)));
  }

  filter(want: InputFrame, now: Moment): InputFrame {
    const p = this.profile;
    const t = ++this.played;
    this.stress = this.warm() / 2 + 0.5;
    if (now.hpFrac < p.panicAt) this.stress *= p.panicMul;
    if (want.ui) {
      this.remember(want.buttons, 0);
      return want;
    }

    if (t >= this.lapseUntil && this.rng.next() < (p.lapsePerMinute * this.stress) / 3600) {
      this.lapseUntil = t + Math.round(p.lapseSeconds * (0.6 + 0.8 * this.rng.next()) * 60);
      this.tally.lapses++;
    }
    if (t < this.lapseUntil) {
      this.remember(want.buttons, this.lastOut.buttons);
      return this.lastOut;
    }

    if (this.lookDebt > 1.2) {
      this.pause(this.lookDebt, "look");
      this.lookDebt = 0;
    }
    if (now.danger && this.pending > 0) this.pending = Math.max(0, Math.min(OWED.max, this.pending) - TICK * OWED.overlap);
    if (this.pending > 0 && !now.danger && now.steady && t >= this.pauseUntil) {
      this.pauseUntil = t + Math.round(this.pending * 60);
      this.pending = 0;
    }
    if (t < this.pauseUntil) {
      if (now.danger) this.pauseUntil = -1;
      else {
        this.remember(want.buttons, 0);
        this.outMove = { x: 0, y: 0 };
        this.idle++;
        return (this.lastOut = { ...NO_INPUT });
      }
    }

    let mx = want.moveX;
    let my = want.moveY;
    if (t < this.wrongWayUntil && !now.danger) {
      mx = -mx;
      my = -my;
    }
    const moving = mx !== 0 || my !== 0;
    const was = this.outMove.x !== 0 || this.outMove.y !== 0;
    const turned = moving && (!was || mx * this.outMove.x + my * this.outMove.y <= 0);
    const wait = Math.round(p.moveLatency * (now.danger ? 1 - EDGE.moveLatency * this.edge : 1) * this.stress * 60);
    if (!moving) this.idle++;
    else {
      if (this.idle >= Math.max(3, wait)) this.wantDir = { x: 0, y: 0 };
      this.idle = 0;
    }
    if (turned) {
      const same = mx * this.wantDir.x + my * this.wantDir.y > 0;
      if (!same) {
        this.wantSince = t;
        this.wantDir = { x: mx, y: my };
        this.lagMul = was ? 1 : START_SHARE;
      }
      const lag = Math.round(wait * this.lagMul);
      if (t - this.wantSince < lag) {
        mx = 0;
        my = 0;
      }
    } else if (moving) this.wantDir = { x: mx, y: my };
    this.outMove = { x: mx, y: my };
    if (this.exploring && !now.danger && (want.moveX || want.moveY)) {
      this.lookDebt = mx || my ? this.lookDebt + (p.detour - 1) * TICK : Math.max(-1, this.lookDebt - TICK);
    }

    let intended = want.buttons;
    const pressed = intended & ~this.prevIn;
    this.masked &= intended;
    let extra = 0;
    for (const b of ACTIONS) {
      if (!(pressed & b)) continue;
      if (b & ATTACKS && !now.work) {
        const gap = Math.round(p.pressGap * (1 - EDGE.pressGap * this.edge) * (0.8 + 0.4 * this.rng.next()) * 60);
        if (t - this.lastAttack < gap || this.rng.next() > p.attackUptime + (1 - p.attackUptime) * EDGE.uptime * this.edge) {
          this.masked |= b;
          this.tally.held++;
          continue;
        }
        this.lastAttack = t;
      }
      if (this.rng.next() < this.wrongRate(b)) {
        this.masked |= b;
        this.tally.wrong++;
        if (this.rng.next() < 0.3) extra |= NEIGHBOUR[b] ?? 0;
      }
      this.uses.set(b, (this.uses.get(b) ?? 0) + 1);
      this.delay.set(b, this.jitter());
    }
    this.prevIn = intended;
    intended &= ~this.masked;
    this.history.unshift(intended);
    this.history.length = HISTORY;
    let buttons = extra;
    for (const b of ACTIONS) if (this.history[this.delay.get(b) ?? 0]! & b) buttons |= b;
    buttons |= intended & ~ACTIONS.reduce((a, b) => a | b, 0);
    return (this.lastOut = { ...want, moveX: mx, moveY: my, buttons });
  }

  private remember(intended: number, _out: number): void {
    this.prevIn = intended;
    this.history.unshift(0);
    this.history.length = HISTORY;
  }

  jumpError(): number {
    const z = this.rng.next() + this.rng.next() + this.rng.next() - 1.5;
    this.uses.set(Button.Jump, (this.uses.get(Button.Jump) ?? 0) + 1);
    return z * 2 * this.profile.timingSd * this.stress;
  }
}
