/**
 * One person against one boss: a chain of attempts from the situation the main playthrough met the fight
 * in, with the same Human throughout (so what they learn on one attempt counts on the next), until they
 * win or run out of patience. Each attempt is a fresh simulation (a respawn restores the fight), so an
 * attempt costs what a balance measurement costs.
 */
import { Flag, type BuiltWorld, type GameSpec, type HumanProfile, type Injection } from "@gen/spec";
import { createSim } from "@gen/sim";
import { Bot } from "../bot";
import type { PlanHints } from "../brain";
import { WorldKnowledge } from "../knowledge";
import type { SkillLevel } from "../skill";
import { Human } from "./human";
import { hurtByAttack } from "./plain";
import { hurtTally, type HurtSplit } from "./split";

/** The temperament (aggression, when to heal, whether a dash is used to dodge) under each profile. */
export const TEMPER: Record<HumanProfile["id"], SkillLevel> = { newcomer: "low", average: "mid", practised: "high" };

export interface HumanAttempt {
  won: boolean;
  seconds: number;
  hpLostPct: number;
  bossLeftPct: number;
  /** Health points taken in the attempt by who dealt them (split.ts). */
  hurt?: HurtSplit;
  /** Seconds of the attempt the boss spent behind a shield (its minions or pylons alive), sampled every tenth of a second. */
  shieldSeconds?: number;
  /** With `FightOptions.label`: health points taken by the boss attack under way (plain.ts `hurtByAttack`). */
  byAttack?: Record<string, number>;
  /** With `FightOptions.label`: attack presses that reached the game. */
  presses?: number;
  /**
   * Set only when true: the attempt ran into its time cap (no win, no fall) with the boss never awake or never
   * damaged. Nothing was fought, so it is not a lost attempt: the chain is cut there ("idle").
   */
  idle?: boolean;
}

export interface HumanFight {
  ref: string;
  won: boolean;
  /** Attempts made (the winning one included). */
  tries: number;
  attempts: HumanAttempt[];
  /** Attack presses the person made per second of fighting, over all attempts. */
  human: Human;
  /**
   * Set when the chain stopped before a win, before its tries were used up and not because it was hopeless:
   * the simulated-time purse ran out ("purse") or the outer clock did ("clock"). Such a chain says nothing about
   * whether the person would have won and is left out of the judgement.
   */
  cut?: "purse" | "clock" | "idle";
}

export interface FightOptions {
  /** Simulated seconds one attempt may last. */
  cap?: number;
  /** Minutes the person has already played when the fight starts (the controls have settled that much). */
  minutesPlayed?: number;
  /** Attempts allowed; default the profile's patience. */
  tries?: number;
  /** Wall-clock time (performance.now()) after which no new attempt starts. */
  deadline?: number;
  /**
   * Simulated seconds of fighting still affordable, shared by the fights that are given the same object: each
   * attempt is taken off it, and no further attempt starts once it is used up. Counting simulated time, not the
   * clock, keeps what verification finds the same on a fast and a slow machine.
   */
  purse?: { seconds: number };
  /** Stop after two attempts in a row that leave the boss more than this share of its health (percent): steering needs no more to know the fight is too hard. */
  hopeless?: number;
  /** Open-world arsenal: fight with the gun in hand. */
  gunner?: boolean;
  /** Fight as a person who cannot plan (human/plain.ts). Off by default. */
  plain?: boolean;
  /** Record where the damage came from and the attack presses (diagnostics; changes nothing in the fight). */
  label?: boolean;
}

export function humanAttempt(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, human: Human, seed: number, hints: PlanHints, o: FightOptions = {}): HumanAttempt {
  const know = new WorldKnowledge(spec, world);
  const pl = know.placements(ref, "boss")[0]!;
  const cap = o.cap ?? 240;
  const sim = createSim({ spec, world, seed, autostart: true, balance });
  sim.inject({ ...start, area: pl.area, hpPct: 100 });
  // A boss held back until its arena's waves are done (#68) is not in the area an injection rebuilds: the start was
  // recorded when it woke (the bot's boss starts are taken at its intro), but an injection carries no wave state, so
  // the try would replay every wave first. Wake it as the start found it: the sim's own injection for a held boss
  // marks the waves done and begins the fight (code review 5, B1 follow-up). Bosses outside a waves region are untouched.
  const waves = spec.regions.some((r) => r.boss === ref && r.beats.some((b) => b.beat === "waves"));
  if (waves && !sim.state.entities.some((e) => e.kind === "boss" && e.ref === ref && e.hp > 0)) {
    try {
      sim.inject({ bossPhase: { ref, phase: 0 } });
    } catch {
      // Not held here after all: the try finds the boss the usual way.
    }
  }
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
  // The fight may already have begun when the situation was recreated (its intro is not seen again).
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
  // Ran out of time without a fall and without ever touching the boss (it slept, or waited behind waves): no fight.
  const idle = !won && sim.state.stats.deaths === deaths0 && (!awake || left >= 100);
  return { ...(idle ? { idle } : {}), won, seconds: t0 < 0 ? cap : (sim.state.tick - t0) / 60, hpLostPct: (100 * (sim.state.stats.damageTaken - dmg0)) / Math.max(1, sim.state.player.maxHp), bossLeftPct: won ? 0 : left, hurt: tally.split, shieldSeconds: Math.round(shielded * 10) / 10, ...(lab ? { byAttack: lab.byAttack, presses } : {}) };
}

export function humanFight(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, profile: HumanProfile, seed: number, hints: PlanHints, o: FightOptions = {}): HumanFight {
  const human = new Human(profile, seed, { minutesPlayed: o.minutesPlayed, ...(o.plain ? { plain: true } : {}) });
  const attempts: HumanAttempt[] = [];
  const tries = o.tries ?? profile.bossTries;
  let cut: HumanFight["cut"];
  for (let i = 0; i < tries; i++) {
    // Cut by the clock or by the simulated-time purse: the chain is incomplete and must not be judged as lost.
    // A seed's first attempt included (code review 5, e13): a chain with no attempt is cut, never judged.
    if (o.deadline !== undefined && performance.now() > o.deadline) {
      cut = "clock";
      break;
    }
    // No attempt starts on an empty purse, a seed's first included: the purse is a limit, not a hint (the one
    // attempt that crosses it is the only overshoot).
    if (o.purse && o.purse.seconds <= 0) {
      cut = "purse";
      break;
    }
    const a = humanAttempt(spec, world, ref, start, balance, human, seed * 131 + i, hints, o);
    if (o.purse) o.purse.seconds -= a.seconds;
    // An attempt in which nothing was fought is not a loss (code review 5, B1 follow-up): the chain is cut there, so
    // the judgement treats the seed as unknown (judgeBoss) instead of as lost.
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

/**
 * `humanFight` by a person who cannot plan (human/plain.ts): the same chain of attempts and the same result shape,
 * with dodges that step out of a warning the shortest way instead of trying inputs on a copy of the game. Not part
 * of the human stage's verdict yet; for measuring how far the planning profile flatters a fight.
 */
export function plainFight(spec: GameSpec, world: BuiltWorld, ref: string, start: Injection, balance: Record<string, number>, profile: HumanProfile, seed: number, hints: PlanHints, o: FightOptions = {}): HumanFight {
  return humanFight(spec, world, ref, start, balance, profile, seed, hints, { ...o, plain: true });
}
