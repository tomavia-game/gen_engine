export type SkillLevel = "low" | "mid" | "high";

export interface Skill {
  level: SkillLevel;
  reaction: number;
  dodge: number;
  aggression: number;
  healAt: number;
  attackGap: number;
  fumble: number;
  dashDodge: boolean;
  slip: number;
}

export const SKILLS: Record<SkillLevel, Skill> = {
  low: { level: "low", reaction: 0.45, dodge: 0.35, aggression: 0.35, healAt: 0.2, attackGap: 0.25, fumble: 0.25, dashDodge: false, slip: 0.5 },
  mid: { level: "mid", reaction: 0.25, dodge: 0.75, aggression: 0.6, healAt: 0.35, attackGap: 0.1, fumble: 0.1, dashDodge: true, slip: 0.2 },
  high: { level: "high", reaction: 0.12, dodge: 0.92, aggression: 0.85, healAt: 0.4, attackGap: 0.02, fumble: 0.02, dashDodge: true, slip: 0.1 },
};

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
