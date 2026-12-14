/**
 * A person at the controls (stream G of the feedback round; docs/feedback/streams/g-difficulty.md).
 *
 * The bots decide what to do; a `Human` changes how well and how fast it gets done. It has three parts:
 *
 * - hands: `filter()` sits between the input the bot intends and the one the simulation gets. Starts and
 *   reversals come late, attack presses come at a person's rate, presses land a little early or late,
 *   some are the wrong button, attention lapses, and all of it is worse at low health.
 * - head: `see()` counts sightings of each kind of warning and each kind of foe, so noticing, reacting and
 *   the choice of a way out improve with exposure, across attempts at the same boss. `readFor()` is the
 *   pause a new instruction or line of dialogue costs.
 * - what it adds up: reading, hesitation, lapses and misses are counted for the report.
 *
 * One Human is one person: keep it across the attempts of a fight so learning carries over. Every random
 * number comes from its own seeded generator; nothing reads a clock. Trials on a saved copy of the game
 * (the bot's forward model) never pass through `filter()`, so thinking ahead costs the person nothing and
 * changes nothing in them.
 */
import { Button, NO_INPUT, type HumanProfile, type InputFrame } from "@gen/spec";
import { BotRng } from "../skill";

const TICK = 1 / 60;
/** Buttons whose presses are actions a person can fumble (movement is handled separately). */
const ACTIONS = [Button.Jump, Button.Attack, Button.Secondary, Button.Special, Button.Dash, Button.Interact, Button.Item] as const;
const ATTACKS = Button.Attack | Button.Secondary | Button.Special;
/** The button a slip most often lands on instead. */
const NEIGHBOUR: Record<number, number> = {
  [Button.Jump]: Button.Dash, [Button.Dash]: Button.Jump, [Button.Attack]: Button.Secondary, [Button.Secondary]: Button.Attack,
  [Button.Special]: Button.Attack, [Button.Interact]: Button.Attack, [Button.Item]: Button.Interact,
};
const HISTORY = 32;
/** A start from rest takes this share of the latency of a reversal. */
export const START_SHARE = 0.5;
/** How much knowing a fight from earlier attempts (Human.edge) closes of the gap to perfect: openings used, reaction time, choice of a way out; and how much it takes off the time between hits and off the lateness of movement (a person who knows what comes moves before they must). */
export const EDGE = { uptime: 0.6, reaction: 0.3, dodge: 0.5, pressGap: 0.3, moveLatency: 0.6 } as const;
/**
 * Reading and looking around owed. At most `max` seconds can be owed: a person who must keep moving reads as they
 * go, and what they could not stop for is not read later in one block. While a fight or other pressure keeps them
 * moving, debt is paid off on the move at `overlap` seconds per second (glancing at the text between steps).
 */
export const OWED = { max: 3, overlap: 0.5 } as const;

export interface HumanTally {
  /** Presses that were the wrong button or did not happen. */
  wrong: number;
  /** Attack presses not made: the person's rate and hesitation against the bot's. */
  held: number;
  lapses: number;
  /** Seconds spent reading and looking around. */
  readSeconds: number;
  lookSeconds: number;
  wrongWays: number;
  /** Jumps that missed where a perfect press would have landed. */
  missedJumps: number;
}

/** What the filter needs to know about the moment. */
export interface Moment {
  hpFrac: number;
  /** A fight is on (a boss, or a foe close by): no stopping to read or look around. */
  danger: boolean;
  /** On the ground (side view) or always true (top view): pauses only start here. */
  steady: boolean;
  /**
   * Work, not a fight: no hostile is near, so attack presses are mining, chopping, building or smashing. A person
   * swings at a rock as fast as they like; only the timing error and wrong presses apply, not the fight's press rate.
   */
  work?: boolean;
}

export class Human {
  readonly rng: BotRng;
  readonly tally: HumanTally = { wrong: 0, held: 0, lapses: 0, readSeconds: 0, lookSeconds: 0, wrongWays: 0, missedJumps: 0 };
  /** Sightings per kind of warning or foe. */
  private readonly seen = new Map<string, number>();
  /** Presses made per action button. */
  private readonly uses = new Map<number, number>();
  /** Ticks this person has played (all attempts together): the controls settle with it. */
  private played = 0;

  // hands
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
  /** Ticks the wanted movement (or the person, paused) has stood still. */
  private idle = 0;
  private lastOut: InputFrame = NO_INPUT;

  /**
   * Fights without planning (human/plain.ts): dodges by stepping out of a warning the shortest way it can see, never
   * by trying inputs on a copy of the game. Off by default; with it off nothing about this person changes.
   */
  readonly plain: boolean;

  constructor(readonly profile: HumanProfile, seed: number, opts: { minutesPlayed?: number; plain?: boolean } = {}) {
    this.rng = new BotRng(seed * 104729 + profile.id.length * 31);
    this.played = Math.round((opts.minutesPlayed ?? 0) * 3600);
    this.plain = opts.plain ?? false;
  }

  /* ------------------------------------------------------------------ head */

  /** 0..1: how well a kind of warning or foe is known after the sightings so far. */
  familiarity(key: string): number {
    const n = this.seen.get(key) ?? 0;
    return 1 - Math.exp(-n / Math.max(0.5, this.profile.learnExposures));
  }

  /** Count one sighting. Returns the familiarity before it (what the person knew when it appeared). */
  see(key: string): number {
    const f = this.familiarity(key);
    this.seen.set(key, (this.seen.get(key) ?? 0) + 1);
    return f;
  }

  /**
   * A fight with this boss begins (each attempt counts once). What a person gets better at from one attempt
   * to the next is mostly not reading single warnings, which they have seen a dozen times by the end of the
   * first attempt, but the fight as a whole: when it is safe to hit, where to stand. `edge` is that knowledge,
   * 0..1; it raises the share of openings used, shortens reactions and improves the choice of a way out.
   */
  fighting(ref: string, attempt: string): void {
    // The harness and the bot may both announce the same attempt: it counts once.
    if (attempt === this.attempt) return;
    this.attempt = attempt;
    this.foe = `fight:${ref}`;
    this.see(this.foe);
  }
  private attempt = "";
  private foe = "";
  /** 0 on the first attempt at the current boss, rising with each further one. */
  get edge(): number {
    if (!this.foe) return 0;
    const n = Math.max(0, (this.seen.get(this.foe) ?? 1) - 1);
    return 1 - Math.exp(-n / Math.max(0.5, this.profile.learnExposures / 2));
  }

  /** Ways out of a foe's attacks this person has seen work (dodge.ts): instinct covers the rest. */
  private readonly dodges = new Set<string>();
  knowsDodge(foe: string, kind: string): boolean {
    return this.dodges.has(`${foe}:${kind}`);
  }
  learnDodge(foe: string, kind: string): void {
    this.dodges.add(`${foe}:${kind}`);
  }

  /** Chance a warning known this well is acted on, and the seconds until the person starts to. */
  noticeChance(f: number): number {
    const [a, b] = this.profile.notice;
    return a + (b - a) * f;
  }
  reactionFor(f: number): number {
    const p = this.profile;
    // Reaction times are skewed: mostly near the typical value, sometimes much slower.
    const spread = 0.85 + 0.3 * this.rng.next() + (this.rng.next() < 0.1 ? 0.4 : 0);
    return (p.reaction + p.unfamiliarExtra * (1 - f)) * spread * this.stress * (1 - EDGE.reaction * this.edge);
  }
  /** Chance the way out picked is the best on offer. */
  dodgeSkill(f: number): number {
    const [a, b] = this.profile.dodgeSkill;
    const base = a + (b - a) * f;
    return (base + (1 - base) * EDGE.dodge * this.edge) / this.stress;
  }

  /**
   * Chance a person runs the wrong way from a warning known this well (0..1): the profile's wrong-press rate, from
   * its first-use value for a new warning to its learned value for a familiar one, worse under stress (plain.ts).
   */
  wrongWayChance(f: number): number {
    const [first, learned] = this.profile.wrongPress;
    return (first + (learned - first) * f) * this.stress;
  }

  /** Seconds to notice and read a text of this many words. */
  readFor(text: string): number {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    if (!words) return 0;
    return this.profile.readOrient + words / this.profile.readWordsPerSecond;
  }

  /**
   * Stop and read (or look) for some seconds from the next safe moment. While pressure keeps the person moving,
   * at most OWED.max is carried (filter): older debt is dropped, as a person who could not stop read on the move.
   */
  pause(seconds: number, kind: "read" | "look" = "read"): void {
    if (seconds <= 0) return;
    this.pending += seconds;
    if (kind === "read") this.tally.readSeconds += seconds;
    else this.tally.lookSeconds += seconds;
  }
  private pending = 0;

  /**
   * Seconds to read a guide line: the instruction and its reason when they are new (the same text with only its
   * counts changed is not read again), the "how" line in full only the first time that exact text is seen.
   */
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

  /** The person is in a place they have not seen: they may set off the wrong way, and they look around as they go. */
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

  /* ----------------------------------------------------------------- hands */

  /** >= 1: how much worse timing and slips are right now (new controls, panic). */
  private stress = 1;

  private warm(): number {
    // 2 at the very start, settling to 1 over the warm-up minutes. `filter` halves the excess, so
    // timing error, slips and lapses are 1.5 times the settled values at the very start.
    const m = this.played / 3600;
    return 1 + Math.exp(-m / Math.max(0.2, this.profile.warmupMinutes / 2));
  }

  private wrongRate(button: number): number {
    const [first, learned] = this.profile.wrongPress;
    const n = this.uses.get(button) ?? 0;
    return (learned + (first - learned) * Math.pow(0.5, n / Math.max(1, this.profile.practiceUses))) * this.stress;
  }

  /** Ticks a press lands late (never early: the bot's intent is the earliest a person could know). */
  private jitter(): number {
    // Sum of uniforms: close enough to a bell curve, and cheap.
    const z = this.rng.next() + this.rng.next() + this.rng.next() - 1.5;
    return Math.max(0, Math.min(HISTORY - 2, Math.round(Math.abs(z) * 2 * this.profile.timingSd * this.stress * 60)));
  }

  /** The input a person's hands produce this tick for the input the bot intends. */
  filter(want: InputFrame, now: Moment): InputFrame {
    const p = this.profile;
    // The person's own clock: a new attempt restarts the game's clock, not theirs.
    const t = ++this.played;
    this.stress = this.warm() / 2 + 0.5;
    if (now.hpFrac < p.panicAt) this.stress *= p.panicMul;
    // Menu and dialogue commands are not motor skill.
    if (want.ui) {
      this.remember(want.buttons, 0);
      return want;
    }

    // A lapse: the hands keep doing what they did and nothing new happens.
    if (t >= this.lapseUntil && this.rng.next() < (p.lapsePerMinute * this.stress) / 3600) {
      this.lapseUntil = t + Math.round(p.lapseSeconds * (0.6 + 0.8 * this.rng.next()) * 60);
      this.tally.lapses++;
    }
    if (t < this.lapseUntil) {
      this.remember(want.buttons, this.lastOut.buttons);
      return this.lastOut;
    }

    // Reading and looking around: stand still, once it is safe to.
    if (this.lookDebt > 1.2) {
      this.pause(this.lookDebt, "look");
      this.lookDebt = 0;
    }
    // Under pressure the person reads on the move, glancing between steps; no more than OWED.max is left for later.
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

    // Movement: stopping is anticipated; starting and reversing wait for the hands.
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
      // Standing still for longer than it takes to start was a real stop (the bot waited, or the
      // person read): going on, even the same way, is a new start. A tick or two is the bot's jitter.
      if (this.idle >= Math.max(3, wait)) this.wantDir = { x: 0, y: 0 };
      this.idle = 0;
    }
    if (turned) {
      const same = mx * this.wantDir.x + my * this.wantDir.y > 0;
      if (!same) {
        this.wantSince = t;
        this.wantDir = { x: mx, y: my };
        // A reversal is two movements (let go, press the other way); a start from rest is one, and quicker.
        this.lagMul = was ? 1 : START_SHARE;
      }
      const lag = Math.round(wait * this.lagMul);
      if (t - this.wantSince < lag) {
        // Not yet. Letting go is quicker than pressing the other way: a reversal stops first, a start stays put.
        mx = 0;
        my = 0;
      }
    } else if (moving) this.wantDir = { x: mx, y: my };
    this.outMove = { x: mx, y: my };
    if (this.exploring && !now.danger && (want.moveX || want.moveY)) {
      // Looking around and hesitating cost (detour - 1) of the time spent actually travelling. Not of
      // the pauses themselves (travel would then cost 1 / (2 - detour)), and the hands' restart after
      // a pause is part of that cost, not added to it.
      this.lookDebt = mx || my ? this.lookDebt + (p.detour - 1) * TICK : Math.max(-1, this.lookDebt - TICK);
    }

    // Buttons: each press may be held back (rate), dropped or swapped (slips), and lands a little late.
    let intended = want.buttons;
    const pressed = intended & ~this.prevIn;
    this.masked &= intended; // a masked press ends when the bot lets go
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
    // Everything that is not an action a person fumbles (weapon switching, sneaking) passes as it is.
    buttons |= intended & ~ACTIONS.reduce((a, b) => a | b, 0);
    return (this.lastOut = { ...want, moveX: mx, moveY: my, buttons });
  }

  private remember(intended: number, _out: number): void {
    this.prevIn = intended;
    this.history.unshift(0);
    this.history.length = HISTORY;
  }

  /**
   * A jump the bot has worked out is pressed by a person: seconds the press is off by (either way).
   * The side-view navigator shifts its take-off by this much running distance.
   */
  jumpError(): number {
    const z = this.rng.next() + this.rng.next() + this.rng.next() - 1.5;
    this.uses.set(Button.Jump, (this.uses.get(Button.Jump) ?? 0) + 1);
    return z * 2 * this.profile.timingSd * this.stress;
  }
}
