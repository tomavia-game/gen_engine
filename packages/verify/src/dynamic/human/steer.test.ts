/**
 * What steering may conclude (code review 5, M5 and the trivial ruling), with stand-in fights and no sim: a floor is
 * the boss's own health AND damage at their floors; adds at their floor alone, or a search that stalled, are not; the
 * search never measures the same numbers twice; "too easy" at tough is a first-try share steering could not bring down.
 */
import { describe, expect, it, vi } from "vitest";
import { HUMAN, HUMAN_ADDS, HUMAN_PASS, HUMAN_STEER } from "@gen/spec";
import type { HumanAttempt, HumanFight } from "./fight";
import { Human } from "./human";
import { steerHumanBoss } from "./judge";
import { emptySplit } from "./split";

const chain = (attempts: HumanAttempt[]): HumanFight => ({ ref: "b", won: attempts[attempts.length - 1]!.won, tries: attempts.length, attempts, human: new Human(HUMAN.average, 1) });
type Fake = (hp: number, dmg: number, adds: number, seed: number) => HumanAttempt[];

/** A measure function over a stand-in fight: three seeds, every measurement recorded, the purse charged. */
function stand(fake: Fake, purse: { seconds: number }, seen: string[] = []) {
  return (hp: number, dmg: number, probe = false, adds = 1): HumanFight[] => {
    if (!probe) seen.push(`${hp.toFixed(6)}:${dmg.toFixed(6)}:${adds.toFixed(6)}`);
    return Array.from({ length: probe ? 1 : 3 }, (_, seed) => {
      const a = fake(hp, dmg, adds, seed).slice(0, probe ? 1 : 4);
      purse.seconds -= a.reduce((x, y) => x + y.seconds, 0);
      return chain(a);
    });
  };
}
const lost = (bossLeftPct: number, hurt = emptySplit()): HumanAttempt => ({ won: false, seconds: 60, hpLostPct: 100, bossLeftPct, hurt });
const won = (hpLostPct = 60, seconds = 60): HumanAttempt => ({ won: true, seconds, hpLostPct, bossLeftPct: 0 });
const atFloor = (o: { hp: number; damage: number }) => o.hp <= HUMAN_STEER.hp[0] && o.damage <= HUMAN_STEER.damage[0];

describe("a floor is the boss's own health and damage (code review 5, M5)", () => {
  it("adds at their floor alone are not a floor: a fight the summons decide, cut by the purse, is unproven", () => {
    // The summons deal nine tenths of the damage; the fight is lost whatever the numbers.
    const split = { ...emptySplit(), boss: 10, summons: 90 };
    const purse = { seconds: 3000 };
    const out = steerHumanBoss("b", {}, stand(() => Array.from({ length: 4 }, () => lost(20, split)), purse), HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, adds: true, stopWhenSame: true });
    expect(out.adds).toBe(HUMAN_ADDS.floor);
    expect(out.floor).toBe(atFloor(out));
    if (!out.floor) expect(out.result.verdict).toBe("unproven");
  });

  it("a stall is no floor: an easing that changed nothing sends the search to the floors once, which settle it", () => {
    // Lost the same way at any numbers above the floors, won at once at them.
    const fake: Fake = (hp, dmg) => (hp <= HUMAN_STEER.hp[0] && dmg <= HUMAN_STEER.damage[0] ? [won()] : Array.from({ length: 4 }, () => lost(20)));
    const purse = { seconds: 1e6 };
    const out = steerHumanBoss("b", {}, stand(fake, purse), HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("ok");
    expect(atFloor(out)).toBe(true);
    expect(out.floor).toBe(true);
  });

  it("never measures the same numbers twice", () => {
    // A fight whose outcome turns on the damage alone: the bisection between too hard and too easy must not repeat itself.
    const fake: Fake = (_hp, dmg, _a, seed) => (dmg > 0.5 ? Array.from({ length: 4 }, () => lost(20)) : dmg > 0.45 + seed * 0.01 ? [lost(10), won()] : [won(5, 40)]);
    for (const pass of [HUMAN_PASS.relaxed, HUMAN_PASS.standard, HUMAN_PASS.tough]) {
      const seen: string[] = [];
      const purse = { seconds: 1e6 };
      steerHumanBoss("b", {}, stand(fake, purse, seen), pass, 4, { rounds: 20, deadline: Infinity, purse, stopWhenSame: true });
      expect(new Set(seen).size).toBe(seen.length);
    }
  });

  it("too hard only with both of the boss's own multipliers at their floors", () => {
    const purse = { seconds: 1e6 };
    const out = steerHumanBoss("b", {}, stand(() => Array.from({ length: 4 }, () => lost(60)), purse), HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("hard");
    expect(out.floor).toBe(true);
    expect(atFloor(out)).toBe(true);
  });
});

describe("too easy (the trivial ruling)", () => {
  const tough = HUMAN_PASS.tough;
  it("at tough, won at the first try on every seed whatever steering does: trivial", () => {
    // Health lost is above tough's trivial line, so only the first-try share says "too easy".
    const purse = { seconds: 1e6 };
    const out = steerHumanBoss("b", {}, stand(() => [won(60)], purse), tough, 6, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.firstTryShare).toBeGreaterThan(tough.firstTry[1]);
    expect(out.result.verdict).toBe("trivial");
  });

  it("at tough, a search the purse ended while it leaned easy is not trivial: harder numbers were not tried", () => {
    // Harder numbers would bring it into the window (lost at the first try above damage x2), but the purse ends first.
    const fake: Fake = (_hp, dmg) => (dmg > 2 ? [lost(20), won(60)] : [won(60)]);
    const purse = { seconds: 200 };
    const out = steerHumanBoss("b", {}, stand(fake, purse), tough, 6, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("ok");
    expect(out.cut).toBe("purse");
  });

  it("at standard (no upper end on first-try wins), winning at once is fine unless almost no health is lost", () => {
    const purse = { seconds: 1e6 };
    expect(steerHumanBoss("b", {}, stand(() => [won(60)], purse), HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true }).result.verdict).toBe("ok");
    const p2 = { seconds: 1e6 };
    expect(steerHumanBoss("b", {}, stand(() => [won(5)], p2), HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse: p2, stopWhenSame: true }).result.verdict).toBe("trivial");
  });
});

describe("tries in which the boss was never fought (B1 follow-up: the scarecrow arena)", () => {
  it("are cut, not lost: the boss is unproven, never hard, and steering does not step on them", () => {
    // Every seed's first try runs out of time before the boss wakes; nothing was fought.
    const purse = { seconds: 1e6 };
    const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] =>
      Array.from({ length: probe ? 1 : 3 }, () => ({ ref: "b", won: false, tries: 0, attempts: [], human: new Human(HUMAN.average, 1), cut: "idle" as const }));
    const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true, extend: () => 1e6 });
    expect(out.result.verdict).toBe("unproven");
    expect(out.cut).toBe("idle");
    expect(out.idle).toBe(3);
    expect([out.hp, out.damage]).toEqual([1, 1]);
  });
});

describe("a search the clock leaves (integration review, A4)", () => {
  it("is aborted, never too hard, and ships the next easier step", () => {
    const purse = { seconds: 1e6 };
    const o = { rounds: 5, deadline: 0.5, purse, stopWhenSame: true };
    // The clock passes the deadline between the check after round 1's measurement and the loop's head, so the loop's
    // own deadline exit is what ends the search (not the check after the first measurement, nor the one after a round).
    // Clock reads: after measurement 0, loop head 1, after measurement 1 (all before the deadline), loop head 2 (past it).
    let calls = 0;
    let reads = 0;
    const spy = vi.spyOn(performance, "now").mockImplementation(() => (calls >= 2 && ++reads > 1 ? 1 : 0));
    try {
      const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] => {
        if (!probe) calls++;
        return Array.from({ length: probe ? 1 : 3 }, () => chain([lost(20), lost(20), lost(20), lost(20)]));
      };
      const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, o);
      expect(calls).toBe(2);
      expect(out.rounds).toBe(1);
      expect(out.aborted).toBe(true);
      expect(out.result.verdict).not.toBe("hard");
      expect(out.untested).toBe(true);
      expect(out.damage).toBeLessThan(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("a fight too easy is made harder, not given up on (stream G, the body rule round)", () => {
  it("a harder step that only made a fight won every time hurt more did change something (hoarfrost at tough)", () => {
    // Won at once on every seed; the length follows the health, the health lost follows damage times length. With the
    // boss's body harmless outside its attacks, the stored hoarfrost was this: at x1 a 31 s fight costing 19%.
    // A later try costs less (the player has learned the fight); a try that would cost all of the health is lost.
    const fake: Fake = (hp, dmg, _a, seed) => {
      const out: HumanAttempt[] = [];
      for (let i = 0; i < 6 && !out.some((a) => a.won); i++) {
        const cost = 19 * dmg * hp * (1 + seed * 0.15) * (1 - 0.12 * i);
        out.push(cost < 100 ? won(cost, 31 * hp) : { ...lost(30), seconds: 25 * hp });
      }
      return out;
    };
    const purse = { seconds: 1e6 };
    const out = steerHumanBoss("b", {}, stand(fake, purse), HUMAN_PASS.tough, 6, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    // Before: the step to damage x2.5 played out the same wins at the same times, read as "changed nothing", and the
    // boss stayed trivial at x1. The health lost is what a trivial verdict reads, so it is part of "the same".
    expect(out.result.verdict).not.toBe("trivial");
    expect(out.hp * out.damage).toBeGreaterThan(1.5);
  });

  it("a boss a lost probe shrank into a trivial fight grows back (drowned_regulator at relaxed)", () => {
    // At full health the newcomer loses a long fight (44% of the boss left after 133 s); shrunk, it wins at once,
    // barely touched. The probe's damage bound was measured at full health and does not hold for the shrunk boss.
    const fake: Fake = (hp, dmg, _a, seed) => (hp > 0.95 ? [lost(44), lost(44), lost(44), lost(44)].map((a) => ({ ...a, seconds: 133 })) : [won(Math.min(99, 22 * dmg * hp * (1 + seed * 0.05)), 50 * hp)]);
    const purse = { seconds: 1e6 };
    const out = steerHumanBoss("b", {}, stand(fake, purse), HUMAN_PASS.relaxed, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.before.verdict).toBe("hard");
    // Before: health x0.4 and damage x0.7, trivial (a 20 s fight costing 6%), the damage held under the probe's x1.
    expect(out.result.verdict).toBe("ok");
    expect(out.hp).toBeGreaterThan(0.4);
  });
});
