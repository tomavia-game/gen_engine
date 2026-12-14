/**
 * Several bosses and one purse of simulated fighting time (code review 5; the boss rush of the replay gate). The purse
 * grows with the bosses to fight, within HUMAN_FIGHT_CAP, and a search the purse ended above the floor says so: the
 * result is still `human.boss_hard` (the numbers measured are the ones the boss would ship with, so the ladder
 * softens it), but its message never claims the multipliers could not ease it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_BOSS_SECONDS, HUMAN_FIGHT_CAP, HUMAN_FIGHT_SECONDS, HUMAN_PASS, HUMAN_STEER, parseSpec } from "@gen/spec";
import { verify } from "../../pipeline";
import type { HumanAttempt, HumanFight } from "./fight";
import { Human } from "./human";
import { steerHumanBoss } from "./judge";
import { humanPurse } from "./stage";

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

describe("a search the purse ended", () => {
  it("is marked, above the floor, when the next measurement could not be paid for", () => {
    const purse = { seconds: 1300 };
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 5, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.result.verdict).toBe("hard");
    expect(out.purseCut).toBe(true);
    expect(out.floor).toBe(false);
    expect(out.damage).toBeGreaterThan(HUMAN_STEER.damage[0]);
  });

  it("is not marked when easing further changed nothing (a floor)", () => {
    const purse = { seconds: 1e9 };
    const out = steerHumanBoss("b", {}, hopeless(purse), pass, 4, { rounds: 50, deadline: Infinity, purse, stopWhenSame: true });
    expect(out.purseCut).toBeUndefined();
    expect(out.floor).toBe(true);
  });
});

describe("the boss rush (four bosses, seed 1234) at standard", () => {
  it("gives each boss its full share, says where the purse ended a hard boss's search, and does not call a boss the lost run never reached a hollow win", async () => {
    const raw = JSON.parse(readFileSync(new URL("./fixtures/boss-rush.json", import.meta.url), "utf8")) as { spec: unknown };
    const spec = parseSpec(raw.spec);
    const { report } = await verify(spec);
    const hard = report.issues.filter((i) => i.code === "human.boss_hard");
    for (const i of hard) {
      expect(i.message).toMatch(new RegExp(`budget of simulated fighting time \\(${HUMAN_BOSS_SECONDS} s for this boss\\) ended the search|even at health`));
      expect(i.severity).toBe("error");
    }
    // The main run lost at the second boss: the fourth, which the win names, was never reached, which says nothing of it.
    expect(report.playtests[0]!.outcome).toBe("lost");
    const unmet = report.issues.filter((i) => i.code === "human.boss_unmet");
    expect(unmet.length).toBeGreaterThan(0);
    for (const u of unmet) expect(u.severity).toBe("warn");
  }, 300_000);
});
