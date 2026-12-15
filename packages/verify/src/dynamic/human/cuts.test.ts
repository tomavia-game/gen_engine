/**
 * After any cut, numbers a complete measurement found too hard never ship (feedback round, stream G, r6): the next
 * easier step ships, said as not tested, never harder than written on either axis, and the creator's line gives the
 * true reason. Stand-in fights, no sim.
 */
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_PASS, HUMAN_STEER, type HumanBossResult } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { HumanAttempt, HumanFight } from "./fight";
import { Human } from "./human";
import { steerHumanBoss } from "./judge";
import { dropUntested, easeBossAfterLoss, type EasedUntested, humanLine, noHarderThan, unprovenNoHarder, whereStopped } from "./stage";

const chain = (attempts: HumanAttempt[], cut?: HumanFight["cut"]): HumanFight => ({
  ref: "b", won: attempts.length ? attempts[attempts.length - 1]!.won : false, tries: attempts.length, attempts, human: new Human(HUMAN.average, 1), ...(cut ? { cut } : {}),
});
const lost = (bossLeftPct: number, seconds = 60): HumanAttempt => ({ won: false, seconds, hpLostPct: 100, bossLeftPct });
const hardChain = () => chain([lost(20), lost(20), lost(20), lost(20)]);

const spec = structuredClone(FIXTURES.side_emberwake!);
const ref = spec.bosses[0]!.id;
const name = spec.bosses[0]!.name;
const ok: HumanBossResult = { ref, tries: 2, wonShare: 1, firstTryShare: 0.33, seconds: 50, hpLostPct: 70, verdict: "ok", judged: 3 };
const hard: HumanBossResult = { ref, tries: 5, wonShare: 0, firstTryShare: 0, seconds: 60, hpLostPct: 100, verdict: "hard", judged: 3 };

describe("an idle cut after a complete too-hard measurement (MUST 1)", () => {
  it("ships the next easier step, untested, and counts the idle seeds of the cut round", () => {
    const purse = { seconds: 1e6 };
    let full = 0;
    const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] => {
      if (probe) return [hardChain()];
      // Round 0 complete and too hard; round 1: one seed never reached the fight.
      return ++full === 1 ? [hardChain(), hardChain(), hardChain()] : [hardChain(), hardChain(), chain([], "idle")];
    };
    const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.cut).toBe("idle");
    expect(out.idle).toBe(1);
    expect(out.untested).toBe(true);
    expect(out.result.verdict).toBe("unproven");
    // Easier than round 0 (as written: x1, x1).
    expect(out.damage).toBeLessThan(1);
    expect(out.hp).toBeLessThanOrEqual(1);
  });

  it("the line names the cut round's count and does not say it was for lack of time", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven" }], 0, "unproven", "", [], [{ ref, why: { kind: "idle", seeds: 1 } }]);
    expect(line).toContain(`${name} was too hard in our last complete test; in the next one the test player never reached the fight on 1 seed, so we made it easier and did not test that version.`);
    expect(line).not.toMatch(/ran out of time to test/);
  });
});

describe("a lost playthrough eased and measured again (MUST 3)", () => {
  it("re-measured too hard: the measured numbers do not ship, one more easier step does, no harder than written", () => {
    const balance: Record<string, number> = { "b.hp": 2, "b.damage": 0.9 };
    let measuredAt: Record<string, number> = {};
    const out = easeBossAfterLoss(balance, "b", () => {
      measuredAt = { ...balance };
      return { ...hard, ref: "b" };
    });
    expect(out.outcome).toBe("hard");
    expect(measuredAt["b.damage"]).toBe(0.63);
    expect(balance["b.damage"]).toBeLessThan(0.63);
    expect(balance["b.hp"] ?? 1).toBeLessThanOrEqual(1);
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven" }], 0, "unproven", "", [], [{ ref, why: { kind: "lossHard" } }]);
    expect(line).toContain(`${name} was too hard in our last test, and still too hard when we tested it again made easier, so we made it easier once more and did not test that version.`);
    expect(line).not.toMatch(/ran out of time/);
  });

  it("re-measured inside the window: the tested numbers ship as they are", () => {
    const balance: Record<string, number> = { "b.hp": 2, "b.damage": 0.9 };
    const out = easeBossAfterLoss(balance, "b", () => ({ ...ok, ref: "b" }));
    expect(out.outcome).toBe("ok");
    expect(balance).toEqual({ "b.hp": 2, "b.damage": 0.63 });
  });

  it("no time to measure again: the eased step ships, no harder than written", () => {
    const balance: Record<string, number> = { "b.hp": 2, "b.damage": 0.9 };
    const out = easeBossAfterLoss(balance, "b", () => undefined);
    expect(out.outcome).toBe("untested");
    expect(balance).toEqual({ "b.damage": 0.63 });
  });
});

describe("every not-proven exit ships no harder than written (MUST 5)", () => {
  it("a hard probe on a short loss, then the clock: the untested step is at most x1 on both axes", () => {
    const purse = { seconds: 1e6 };
    const o = { rounds: 5, deadline: Infinity, purse, stopWhenSame: true };
    // Lost quickly with most of the boss left: the probe's step raises health (the fight looked too short).
    const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] => {
      if (!probe) o.deadline = 0;
      return Array.from({ length: probe ? 1 : 3 }, () => chain([lost(60, 5), lost(60, 5), lost(60, 5), lost(60, 5)]));
    };
    const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, o);
    expect(out.aborted).toBe(true);
    expect(out.untested).toBe(true);
    // What the search hands the stage can be above as written ...
    expect(out.hp).toBeGreaterThan(1);
    // ... and what the stage ships is not.
    unprovenNoHarder(out);
    expect(out.hp).toBeLessThanOrEqual(1);
    expect(out.damage).toBeLessThanOrEqual(1);
  });
});

describe("a boss the clock cut keeps what was eased and nothing above as written (G1 b)", () => {
  it("a stored x3.76 health ships at most x1; a search's easing ships", () => {
    const balance: Record<string, number> = { "b.hp": 3.76 };
    noHarderThan(balance, "b");
    expect(balance).toEqual({});
    const eased: Record<string, number> = { "b.hp": 3.76 };
    noHarderThan(eased, "b", { hp: 0.8, damage: 0.6 });
    expect(eased).toEqual({ "b.hp": 0.8, "b.damage": 0.6 });
  });
});

describe("made easier than written, only when it was lost as written", () => {
  it("a boss lost at the numbers first tried is not said to be lost as written", () => {
    const line = humanLine(spec, "tough", HUMAN.practised, [{ ...ok, eased: true }], 4, "ok", "", [], [], [], [], [ref]);
    expect(line).not.toMatch(/as written/);
    expect(line).toContain(`${name} was made easier, because that player could not beat it at the numbers first tried.`);
  });
});

describe("second read on stream G's hand-in (B-1, M-1, m-2, m-3)", () => {
  const won = (seconds = 50, hpLostPct = 10): HumanAttempt => ({ won: true, seconds, hpLostPct, bossLeftPct: 0 });
  it("B-1: a hard probe's raised health, then a purse-cut measurement, ships at most x1 on both axes", () => {
    const purse = { seconds: 1e6 };
    const o = { rounds: 5, deadline: Infinity, purse, stopWhenSame: true };
    const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] => {
      if (probe) return [chain([lost(85, 3)])];
      // The first full measurement: one seed won, the others cut by the purse (no complete answer).
      purse.seconds = 0;
      return [chain([lost(50, 5), won()]), chain([lost(50, 5)], "purse"), chain([lost(50, 5)], "purse")];
    };
    const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, o);
    expect(out.result.verdict).toBe("unproven");
    expect(out.untested).toBeUndefined();
    expect(out.measuredHard).toBeUndefined();
    expect(out.hp).toBeGreaterThan(1);
    unprovenNoHarder(out);
    expect(out.hp).toBeLessThanOrEqual(1);
    expect(out.damage).toBeLessThanOrEqual(1);
  });
  it("M-1: a later complete trivial measurement ships instead of the too-hard best, and the sentence says both", () => {
    const purse = { seconds: 1e6 };
    let full = 0;
    // Round 0 too hard (every seed wins only at try 4); round 1 eased is trivial (won at once, barely touched); round 2 cut.
    const measure = (_hp: number, _dmg: number, probe = false): HumanFight[] => {
      if (probe) return [chain([lost(20, 40), lost(20, 40), lost(20, 40), won()])];
      full++;
      if (full === 1) return Array.from({ length: 3 }, () => chain([lost(20, 40), lost(20, 40), lost(20, 40), won()]));
      // Won at once and short (below the window's length), so its miss is above round 0's: the search's best stays on round 0.
      if (full === 2) return Array.from({ length: 3 }, () => chain([won(10, 2)]));
      purse.seconds = 0;
      return [chain([lost(50, 5)], "purse"), chain([lost(50, 5)], "purse"), chain([lost(50, 5)], "purse")];
    };
    const out = steerHumanBoss("b", {}, measure, HUMAN_PASS.standard, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("trivial");
    expect(out.measuredHard).toBeUndefined();
    expect(out.untested).toBeUndefined();
    expect(out.hardFrom).toEqual({ hp: 1, damage: 1 });
    expect(out.damage).toBeLessThan(1);
  });
  it("M-1: the sentence names the too-hard numbers it was eased from and what was not tried", () => {
    const out = { hp: 0.8, damage: 0.6, rounds: 2, cut: "purse", hardFrom: { hp: 1, damage: 1 } } as Parameters<typeof whereStopped>[0];
    const at = whereStopped(out, "the budget");
    expect(at).toBe("at health x0.8 and damage x0.6, eased from health x1 and damage x1, which was too hard; the budget ended the search; numbers between the two were not tried");
    expect(at).not.toMatch(/harder numbers were not tried/);
  });
  it("m-2: a boss shipped untested after a cut, then re-measured after a lost playthrough, gets one sentence", () => {
    const list: EasedUntested[] = [ref, { ref: "other", why: { kind: "stall" } }];
    dropUntested(list, ref);
    expect(list).toEqual([{ ref: "other", why: { kind: "stall" } }]);
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, eased: true }], 0, "ok", "", [], list);
    expect(line).not.toMatch(/ran out of time to test/);
  });
  it("m-3: a step that moves nothing ships one easing step, not the floors", () => {
    const purse = { seconds: 1e6 };
    let full = 0;
    // Every point of damage dealt by the summons: each too-hard round cuts the adds until they reach their floor, and
    // from there a step moves nothing (no damage of the boss's own to cut, the fight's length inside the window).
    const adder = (left: number): HumanAttempt => ({ ...lost(left, 40), hurt: { boss: 0, summons: 100, arena: 0, world: 0, refs: {} } });
    const measure = (_hp: number, _dmg: number, probe = false, adds = 1): HumanFight[] => {
      full++;
      if (probe) return [chain([adder(20)])];
      // The round at the adds' floor is complete; the purse is empty after it, so the search is cut there.
      if (adds <= 0.25 + 1e-9) purse.seconds = 0;
      // Each round a little nearer (the boss left with less), so no round reads as a step that changed nothing.
      return Array.from({ length: 3 }, () => chain([adder(30 - full), adder(30 - full), adder(30 - full), adder(30 - full)]));
    };
    const out = steerHumanBoss("b", { "b.damage": 0.8 }, measure, HUMAN_PASS.standard, 4, { rounds: 10, deadline: Infinity, purse, stopWhenSame: true, adds: true });
    expect(out.adds).toBe(0.25);
    expect(out.untested).toBe(true);
    // One step below the last complete measurement (x0.8 damage), not the floors.
    expect(out.damage).toBe(0.56);
    expect(out.hp).toBe(1);
  });
});
