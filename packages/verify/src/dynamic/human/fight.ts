import { Flag, type BuiltWorld, type GameSpec, type HumanProfile, type Injection } from "@gen/spec";
import { createSim } from "@gen/sim";
import { Bot } from "../bot";
import type { PlanHints } from "../brain";
import { WorldKnowledge } from "../knowledge";
import type { SkillLevel } from "../skill";
import { Human } from "./human";
import { hurtByAttack } from "./plain";
import { hurtTally, type HurtSplit } from "./split";

export const TEMPER: Record<HumanProfile["id"], SkillLevel> = { newcomer: "low", average: "mid", practised: "high" };

export interface HumanAttempt {
  won: boolean;
  seconds: number;
  hpLostPct: number;
  bossLeftPct: number;
  hurt?: HurtSplit;
  shieldSeconds?: number;
  byAttack?: Record<string, number>;
  presses?: number;
  idle?: boolean;
}

export interface HumanFight {
  ref: string;
  won: boolean;
  tries: number;
  attempts: HumanAttempt[];
  human: Human;
  cut?: "purse" | "clock" | "idle";
}

export interface FightOptions {
  cap?: number;
  minutesPlayed?: number;
  tries?: number;
  deadline?: number;
  purse?: { seconds: number };
  hopeless?: number;
  gunner?: boolean;
  plain?: boolean;
  label?: boolean;
}

export function humanAttempt(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, human: Human, seed: number, hints: PlanHints, o: FightOptions = {}): HumanAttempt {
  const know = new WorldKnowledge(spec, world);
  const pl = know.placements(ref, "boss")[0]!;
  const cap = o.cap ?? 240;
  const sim = createSim({ spec, world, seed, autostart: true, balance });
  sim.inject({ ...start, area: pl.area, hpPct: 100 });
  sim.drainEvents();
  const tally = hurtTally(sim);
  const lab = o.label ? hurtByAttack(sim, spec) : null;
  let presses = 0;
  const onEvents = lab
    ? (ev: Parameters<typeof tally.take>[0]) => {
        tally.take(ev);
        lab.take(ev);
        for (const x of ev) if (x.t === "attack" && x.id === sim.state.player.entity) presses++;
      }
    : tally.take;
  const bot = new Bot(sim, spec, { seed, hints, maxBossAttempts: 1, skill: TEMPER[human.profile.id], human, gunner: o.gunner, onEvents });
  human.fighting(ref, `${ref}:${seed}:1`);
  const dmg0 = sim.state.stats.damageTaken;
  const deaths0 = sim.state.stats.deaths;
  let t0 = -1;
  let left = 100;
  let awake = false;
  let shielded = 0;
  bot.runUntil(() => {
    const b = sim.state.boss;
    if (b && t0 < 0) t0 = sim.state.tick;
    if (b) left = (100 * b.hp) / Math.max(1, b.maxHp);
    if (b && b.ref === ref) awake = true;
    if (b && sim.state.tick % 6 === 0 && sim.state.entities.some((e) => e.kind === "boss" && e.hp > 0 && (e.flags & Flag.Shielded) !== 0)) shielded += 0.1;
    return bot.bossesDown.has(ref) || sim.state.stats.deaths > deaths0;
  }, cap, { kind: "boss", area: pl.area, ref, x: pl.spawn.x, y: pl.spawn.y, why: `fight ${ref}` });
  const won = bot.bossesDown.has(ref);
  const idle = !won && sim.state.stats.deaths === deaths0 && (!awake || left >= 100);
  return { ...(idle ? { idle } : {}), won, seconds: t0 < 0 ? cap : (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left, hurt: tally.split, shieldSeconds: Math.round(shielded * 10) / 10, ...(lab ? { byAttack: lab.byAttack, presses } : {}) };
}

export function humanFight(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, profile: HumanProfile, seed: number, hints: PlanHints, o: FightOptions = {}): HumanFight {
  const human = new Human(profile, seed, { minutesPlayed: o.minutesPlayed, ...(o.plain ? { plain: true } : {}) });
  const attempts: HumanAttempt[] = [];
  const tries = o.tries ?? profile.bossTries;
  let cut: HumanFight["cut"];
  for (let i = 0; i < tries; i++) {
    if (o.deadline !== undefined && performance.now() > o.deadline) {
      cut = "clock";
      break;
    }
    if (o.purse && o.purse.seconds <= 0) {
      cut = "purse";
      break;
    }
    const a = humanAttempt(spec, world, ref, start, balance, human, seed * 131 + i, hints, o);
    if (o.purse) o.purse.seconds -= a.seconds;
    if (a.idle) {
      cut = "idle";
      break;
    }
    attempts.push(a);
    if (a.won) break;
    if (o.hopeless !== undefined && i >= 1 && a.bossLeftPct > o.hopeless && attempts[i - 1]!.bossLeftPct > o.hopeless) break;
  }
  return { ref, won: attempts[attempts.length - 1]?.won ?? false, tries: attempts.length, attempts, human, ...(cut ? { cut } : {}) };
}

export function plainFight(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, profile: HumanProfile, seed: number, hints: PlanHints, o: FightOptions = {}): HumanFight {
  return humanFight(spec, world, ref, start, balance, profile, seed, hints, { ...o, plain: true });
}
