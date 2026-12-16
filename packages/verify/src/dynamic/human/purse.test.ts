/**
 * Several bosses and one purse of simulated fighting time (code review 5; the boss rush of the replay gate). The purse
 * grows with the bosses to fight, within HUMAN_FIGHT_CAP. A search the purse ended above the floor is first given what
 * is left of that cap once; if it is still cut, the boss is "unproven" (human.unproven with the numbers), never
 * "too hard": a person was measured losing at those numbers, but easier ones were not tried (code review 5, B1).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_BOSS_SECONDS, HUMAN_FIGHT_CAP, HUMAN_FIGHT_SECONDS, HUMAN_PASS, HUMAN_STEER, parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import type { HumanAttempt, HumanFight } from "./fight";
import { Human } from "./human";
import { steerHumanBoss } from "./judge";
import { humanPurse } from "./stage";
import { earlierBossGrants } from "./unmet";

const pass = HUMAN_PASS.standard;
const chain = (attempts: HumanAttempt[]): HumanFight => ({ ref: "b", won: attempts[attempts.length - 1]!.won, tries: attempts.length, attempts, human: new Human(HUMAN.average, 1) });
const loss: HumanAttempt = { won: false, seconds: 100, hpLostPct: 100, bossLeftPct: 20 };

/** A fight lost on every seed whatever the numbers, each measurement costing 3 seeds x 4 tries x 100 s. */
function hopeless(purse: { seconds: number }) {
  return (_hp: number, _dmg: number, probe = false): HumanFight[] =>
    Array.from({ length: probe ? 1 : 3 }, () => {
      const a = Array.from({ length: probe ? 1 : 4 }, () => loss);
      purse.seconds -= a.length * 100;
      return chain(a);
    });
}

describe("the purse grows with the bosses", () => {
  it("one or two bosses keep the old purse; three get their full share; four and more stop at the cap", () => {
    expect(humanPurse(1)).toBe(HUMAN_FIGHT_SECONDS);
    expect(humanPurse(2)).toBe(HUMAN_FIGHT_SECONDS);
    expect(humanPurse(3)).toBe(3 * HUMAN_BOSS_SECONDS);
    expect(humanPurse(4)).toBe(HUMAN_FIGHT_CAP);
    expect(humanPurse(9)).toBe(HUMAN_FIGHT_CAP);
  });
});

describe("a search the purse ended (code review 5, B1)", () => {
  it("off its window above the floor with the purse empty: unproven with the numbers, never hard", () => {
    const purse = { seconds: 1300 };
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("unproven");
    expect(out.measuredHard).toBe(true);
    expect(out.cut).toBe("purse");
    expect(out.floor).toBe(false);
    expect(out.damage).toBeGreaterThan(HUMAN_STEER.damage[0]);
    // The measurement itself is kept: what the creator is told rests on it.
    expect(out.result.wonShare).toBe(0);
    expect(out.result.judged).toBe(3);
  });

  it("the same with an extension that brings nothing: asked once, still unproven", () => {
    const purse = { seconds: 1300 };
    let asked = 0;
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true, extend: () => (asked++, 0) });
    expect(asked).toBe(1);
    expect(out.result.verdict).toBe("unproven");
    expect(out.extended).toBeUndefined();
  });

  it("the extension pays for the rest of the search: at the floor and still lost, it is hard, and proven", () => {
    const purse = { seconds: 1300 };
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true, extend: () => 1e6 });
    expect(out.extended).toBe(1e6);
    expect(out.result.verdict).toBe("hard");
    expect(out.floor).toBe(true);
    expect(out.cut).toBeUndefined();
    expect([out.hp, out.damage]).toEqual([HUMAN_STEER.hp[0], HUMAN_STEER.damage[0]]);
  });

  it("a fight that only fits below where the purse ran out: unproven without the extension, inside the window with it", () => {
    // Won at the first try whenever the boss's damage is at most x0.3, lost on every try above it.
    const fits = (purse: { seconds: number }) => (_hp: number, dmg: number, probe = false): HumanFight[] =>
      Array.from({ length: probe ? 1 : 3 }, () => {
        const a = dmg <= 0.3 ? [{ won: true, seconds: 50, hpLostPct: 70, bossLeftPct: 0 }] : Array.from({ length: probe ? 1 : 4 }, () => loss);
        purse.seconds -= a.reduce((x, y) => x + y.seconds, 0);
        return chain(a);
      });
    const p1 = { seconds: 1300 };
    expect(steerHumanBoss("b", {}, fits(p1), pass, 4, { rounds: 5, deadline: Infinity, purse: p1, stopWhenSame: true }).result.verdict).toBe("unproven");
    const p2 = { seconds: 1300 };
    const out = steerHumanBoss("b", {}, fits(p2), pass, 4, { rounds: 5, deadline: Infinity, purse: p2, stopWhenSame: true, extend: () => 3600 });
    expect(out.result.verdict).toBe("ok");
    expect(out.damage).toBeLessThanOrEqual(0.3);
  });

  it("ships the next easier step, never numbers a complete measurement found too hard (integration ruling)", () => {
    // Too hard at every damage above x0.05: whatever the search measures is lost on every seed.
    const measured: string[] = [];
    const purse = { seconds: 1300 };
    const inner = hopeless(purse);
    const measure = (hp: number, dmg: number, probe = false): HumanFight[] => {
      if (!probe) measured.push(`${hp.toFixed(2)}:${dmg.toFixed(2)}`);
      return inner(hp, dmg, probe);
    };
    const out = steerHumanBoss("b", {}, measure, pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.cut).toBe("purse");
    expect(out.untested).toBe(true);
    expect(out.result.verdict).toBe("unproven");
    // Written: the step after the last (here only) complete measurement, which was at x1 and x1.
    expect(measured).toEqual(["1.00:1.00"]);
    expect(measured).not.toContain(`${out.hp.toFixed(2)}:${out.damage.toFixed(2)}`);
    expect(out.damage).toBeLessThan(1);
    expect(out.damage).toBeGreaterThan(HUMAN_STEER.damage[0]);
  });

  it("when that step would go below the floor, the floors are written", () => {
    const purse = { seconds: 1300 };
    const out = steerHumanBoss("b", { "b.hp": 0.16, "b.damage": 0.1 }, hopeless(purse), pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.untested).toBe(true);
    expect([out.hp, out.damage]).toEqual([HUMAN_STEER.hp[0], HUMAN_STEER.damage[0]]);
  });

  it("is never hard because the rounds ran out above the floor", () => {
    const purse = { seconds: 1e9 };
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 1, deadline: Infinity, purse });
    expect(out.result.verdict).toBe("unproven");
    expect(out.cut).toBe("rounds");
  });
});

describe("the boss rush (four bosses, seed 1234) at standard", () => {
  it("never calls a boss too hard short of its floors, and does not call a boss the lost run never reached a hollow win", async () => {
    const raw = JSON.parse(readFileSync(new URL("./fixtures/boss-rush.json", import.meta.url), "utf8")) as { spec: unknown };
    const spec = parseSpec(raw.spec);
    // Premise, the body rule (FEEL.bossBodyInAttackOnly, on): with the body harmless outside its body attacks the mid
    // bot's main run wins the boss rush as written, so the lost run this test is about no longer arises. Solarch, the
    // second boss, is made the one it loses to: toughness 5 and every attack one power higher (the main run gives up
    // on it after 2 failed attempts; Harrow and Hiemal are never reached).
    const solarch = spec.bosses[1]!;
    solarch.toughness = 5;
    for (const p of solarch.phases) for (const a of p.attacks) a.power = Math.min(5, a.power + 1);
    const { report } = await verify(spec);
    // Too hard only at the floors of the boss's own multipliers (B1, M5); a search the budget ended is unproven and says so.
    expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    for (const i of report.issues.filter((x) => x.code === "human.boss_floor_hard")) {
      const ref = spec.bosses[Number(/bosses\[(\d+)\]/.exec(i.path)![1])]!.id;
      expect(report.balance[`${ref}.hp`]).toBe(HUMAN_STEER.hp[0]);
      expect(report.balance[`${ref}.damage`]).toBe(HUMAN_STEER.damage[0]);
    }
    for (const i of report.issues.filter((x) => x.code === "human.unproven" && /not proven too hard/.test(x.message))) {
      expect(i.message).toMatch(/easier numbers \(down to health x0\.15, damage x0\.1\) were not tried/);
      expect(i.severity).toBe("info");
    }
    for (const b of report.human!.bosses.filter((x) => x.verdict === "unproven")) expect(report.human!.line).toContain(spec.bosses.find((x) => x.id === b.ref)!.name);
    // The main run lost at the second boss: the bosses after it were never reached, which says nothing of them (M2).
    expect(report.playtests[0]!.outcome).toBe("lost");
    expect(Object.keys(report.playtests[0]!.bossFights)).toEqual(["verdance", "solarch"]);
    const unmet = report.issues.filter((i) => i.code === "human.boss_unmet");
    // Harrow (a stage asks for it) was fought from an injected situation: a warning, not a hollow win.
    expect(unmet.length).toBeGreaterThan(0);
    for (const u of unmet) {
      expect(u.severity).toBe("warn");
      expect(u.message).toMatch(/what beating the bosses before it gives/);
    }
    // A run that confirmed the numbers and beat the boss the win names clears the warning about it.
    const beat = report.playtests.slice(1).some((p) => p.bossFights.hiemal?.won);
    expect(beat).toBe(true);
    expect(unmet.some((u) => u.path === "bosses[3]")).toBe(false);
  }, 300_000);
});

describe("an injected fight starts with what the bosses before it give (M2)", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/boss-rush.json", import.meta.url), "utf8")) as { spec: unknown };
  const spec = parseSpec(raw.spec);
  it("adds the abilities and items of the bosses the situation has not beaten yet, and none twice", () => {
    // The run's latest situation: Verdance beaten (dash and one crown in hand), the quest at Solarch's stage.
    const at = { quests: { turn_of_year: 2 }, abilities: ["double_jump", "dash"], items: { season_crown: 1 } };
    const g = earlierBossGrants(spec, "hiemal", at);
    expect(g.abilities).toEqual(["double_jump", "dash", "glide", "ground_pound"]);
    // Solarch and Harrow each give a crown twice (the stage's reward and the rule on their defeat).
    expect(g.items!.season_crown).toBe(5);
    expect(g.items!.sun_feather).toBe(1);
    expect(g.items!.iron_acorn).toBe(1);
    // Nothing for the boss itself, and nothing for Verdance (the situation is past it).
    expect(earlierBossGrants(spec, "verdance", at)).toEqual(at);
    // The input is not changed.
    expect(at.abilities).toEqual(["double_jump", "dash"]);
  });
});
