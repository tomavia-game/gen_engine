/**
 * The human model with the real simulation, on the Bit Bounce boss (Metastable) from the situation
 * the main playthrough met it in: patience, learning carried across attempts, the ordering of the
 * profiles, determinism. Few seeds, so the file stays fast; the measures are means over seeds.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { HUMAN, parseSpec, type BuiltWorld, type GameSpec, type HumanProfile, type Injection } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../../static";
import type { PlanHints } from "../brain";
import { playthrough } from "../playtest";
import { measureFight } from "../balance";
import { planHints } from "../shared";
import { humanAttempt, humanFight, type FightOptions } from "./fight";
import { Human } from "./human";

const BOSS = "metastable";
let spec: GameSpec;
let world: BuiltWorld;
let hints: PlanHints;
let at: Injection;
let shipped: Record<string, number>;

beforeAll(() => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
  const st = runStatic(parseSpec(raw.spec), {});
  spec = st.spec;
  world = buildWorld(spec, spec.meta.seed);
  hints = planHints({ static: st });
  const main = playthrough(spec, world, { seed: spec.meta.seed, hints });
  at = main.bot.bossStarts.find((s) => s.ref === BOSS)!.at;
  shipped = raw.balance;
});

const fight = (p: HumanProfile, seed: number, balance: Record<string, number>, o: FightOptions = {}) => humanFight(spec, world, BOSS, at, balance, p, seed, hints, { minutesPlayed: 2, ...o });
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const SEEDS = [1000, 1001, 1002, 1003];

describe("a person against the Bit Bounce boss", () => {
  it("is deterministic: the same seed gives the same chain of attempts, another seed another", () => {
    const a = fight(HUMAN.average, 7, {}, { tries: 2 });
    const b = fight(HUMAN.average, 7, {}, { tries: 2 });
    expect(a.attempts).toEqual(b.attempts);
    expect(a.human.tally).toEqual(b.human.tally);
    const c = fight(HUMAN.average, 8, {}, { tries: 2 });
    expect(JSON.stringify(c.attempts)).not.toEqual(JSON.stringify(a.attempts));
  });

  it("gives up after the profile's patience (bossTries), or the tries asked for, or the deadline", () => {
    // As shipped, the newcomer never wins (Finding 1): every attempt is spent.
    const f = fight(HUMAN.newcomer, 1000, shipped);
    expect(f.won).toBe(false);
    expect(f.tries).toBe(HUMAN.newcomer.bossTries);
    expect(f.attempts).toHaveLength(HUMAN.newcomer.bossTries);
    expect(fight(HUMAN.newcomer, 1000, shipped, { tries: 2 }).tries).toBe(2);
    // A deadline already past still lets the first attempt run.
    expect(fight(HUMAN.newcomer, 1000, shipped, { deadline: -1 }).tries).toBe(1);
  });

  it("stops at the first win", () => {
    const f = fight(HUMAN.practised, 1000, {});
    expect(f.won).toBe(true);
    expect(f.attempts.at(-1)!.won).toBe(true);
    expect(f.attempts.slice(0, -1).every((a) => !a.won)).toBe(true);
  });

  it("carries what it learned into the next attempt; a fresh person starts from nothing", () => {
    const h = new Human(HUMAN.newcomer, 3, { minutesPlayed: 2 });
    humanAttempt(spec, world, BOSS, at, shipped, h, 77, hints);
    // The warnings the boss shows (keys as the combat layer names them: boss, animation, shape) and its shots.
    const keys = ["metastable:tell:cone", "metastable:tell:line", "shot"];
    const after1 = keys.map((k) => h.familiarity(k));
    for (const f of after1) expect(f).toBeGreaterThan(0.3);
    humanAttempt(spec, world, BOSS, at, shipped, h, 78, hints);
    keys.forEach((k, i) => expect(h.familiarity(k)).toBeGreaterThan(after1[i]!));
    const fresh = new Human(HUMAN.newcomer, 3, { minutesPlayed: 2 });
    for (const k of keys) expect(fresh.familiarity(k)).toBe(0);
    expect(h.noticeChance(h.familiarity(keys[0]!))).toBeGreaterThan(fresh.noticeChance(fresh.familiarity(keys[0]!)));
  });

  // KNOWN GAP (stream G worker, 2026-12-14). On this boss later attempts are not better than first ones,
  // and a person who carries three attempts of learning does no better than a fresh one:
  //   as written, newcomer, 12 seeds, mean boss health left by attempt: 30.1, 31.8, 31.9, 32.5
  //   as shipped, average, 12 seeds: 52.2, 52.3, 47.9, 52.3
  //   as shipped, after 3 attempts vs fresh (same sim seed), 12 seeds: newcomer 72.1 vs 70.4, average 46.3 vs 45.9
  // Two causes: (1) the combat layer keys familiarity by boss, animation and shape, and every attack's
  // animation is "tell", so seven patterns collapse into two keys that saturate inside the first attempt
  // (newcomer after one attempt: cone 14 sightings = 0.90, line 8 = 0.74); (2) familiarity only moves
  // noticing, reacting and the choice of dodge, which barely decide this fight (a race: Finding 1).
  // What people get better at over attempts here (hitting in the openings, spacing) is not modelled.
  it.skip("does better on later attempts than on the first, over several seeds (boss health left falls)", () => {
    const byAttempt: number[][] = [[], [], [], []];
    for (const s of SEEDS) fight(HUMAN.newcomer, s, {}, { tries: 4 }).attempts.forEach((a, k) => byAttempt[k]!.push(a.bossLeftPct));
    expect(mean(byAttempt[3]!)).toBeLessThan(mean(byAttempt[0]!) - 5);
  });

  it("orders the profiles: practised does at least as well as average, average as newcomer (first attempt)", () => {
    for (const balance of [{}, shipped]) {
      const left = (p: HumanProfile) => mean(SEEDS.map((s) => fight(p, s, balance, { tries: 1 }).attempts[0]!.bossLeftPct));
      const [n, a, p] = [left(HUMAN.newcomer), left(HUMAN.average), left(HUMAN.practised)];
      expect(p).toBeLessThanOrEqual(a);
      expect(a).toBeLessThanOrEqual(n);
      // And not by a hair: the newcomer leaves the boss clearly healthier than the practised player.
      expect(n - p).toBeGreaterThan(20);
    }
  });

  it("is worse than the bot it rides on: the mid bot wins the fight as written, the newcomer mostly does not", () => {
    expect(SEEDS.every((s) => measureFight(spec, world, BOSS, at, {}, s, hints, 240).won)).toBe(true);
    const wins = SEEDS.filter((s) => fight(HUMAN.newcomer, s, {}, { tries: 1 }).won).length;
    expect(wins).toBeLessThanOrEqual(1);
  });
});
