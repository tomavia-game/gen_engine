/**
 * Bot skill levels. They differ in how a human of that level plays, so a
 * result says something about difficulty: how fast they react to a telegraph,
 * how often they get out of it, how eagerly they fight, and when they heal.
 */
export type SkillLevel = "low" | "mid" | "high";

export interface Skill {
  level: SkillLevel;
  /** Seconds between a telegraph appearing and the bot reacting to it. */
  reaction: number;
  /** Chance a seen telegraph is dodged at all. */
  dodge: number;
  /** 0..1: how readily the bot engages enemies near its route rather than passing. */
  aggression: number;
  /** Health fraction below which the bot drinks a heal or backs off. */
  healAt: number;
  /** Extra seconds between attack presses (button mashing speed). */
  attackGap: number;
  /** Chance per decision to fumble an attack (swing at nothing, mistime). */
  fumble: number;
  /** Uses dash to dodge. */
  dashDodge: boolean;
  /** Chance a dodge the bot has worked out is fumbled anyway (it stays put): reading a telegraph is not the same as escaping it. */
  slip: number;
}

export const SKILLS: Record<SkillLevel, Skill> = {
  low: { level: "low", reaction: 0.45, dodge: 0.35, aggression: 0.35, healAt: 0.2, attackGap: 0.25, fumble: 0.25, dashDodge: false, slip: 0.5 },
  mid: { level: "mid", reaction: 0.25, dodge: 0.75, aggression: 0.6, healAt: 0.35, attackGap: 0.1, fumble: 0.1, dashDodge: true, slip: 0.2 },
  high: { level: "high", reaction: 0.12, dodge: 0.92, aggression: 0.85, healAt: 0.4, attackGap: 0.02, fumble: 0.02, dashDodge: true, slip: 0.1 },
};

/** Deterministic per-bot random numbers (mulberry32). Never Math.random. */
export class BotRng {
  private s: number;
  constructor(seed: number) {
    this.s = (seed ^ 0x5bd1e995) | 0;
  }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  get state(): number {
    return this.s;
  }
  set state(v: number) {
    this.s = v;
  }
}
