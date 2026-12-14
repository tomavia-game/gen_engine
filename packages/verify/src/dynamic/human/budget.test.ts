/**
 * What the human stage may and may not conclude when its budget runs out, and what the creator is told
 * (code review 4, findings 2 and 3): a chain of attempts cut by the budget is not a lost fight, and a
 * playthrough that was not won is never reported as finished.
 */
import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_PASS, type HumanBossResult } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../../pipeline";
import type { HumanAttempt, HumanFight } from "./fight";
import { Human } from "./human";
import { humanLine, judgeBoss } from "./stage";

const pass = HUMAN_PASS.standard;
const win = (seconds = 40, hpLostPct = 60): HumanAttempt => ({ won: true, seconds, hpLostPct, bossLeftPct: 0 });
const loss = (bossLeftPct = 30): HumanAttempt => ({ won: false, seconds: 40, hpLostPct: 100, bossLeftPct });
const chain = (attempts: HumanAttempt[], cut?: HumanFight["cut"]): HumanFight => ({
  ref: "b", won: attempts[attempts.length - 1]!.won, tries: attempts.length, attempts, human: new Human(HUMAN.average, 1), ...(cut ? { cut } : {}),
});

describe("a chain of attempts the budget cut is not judged", () => {
  it("two seeds that won and one cut after a single lost attempt: won by every judged seed, not by two thirds", () => {
    const b = judgeBoss("b", [chain([loss(), win()]), chain([win()]), chain([loss()], "purse")], pass, 4);
    expect(b.judged).toBe(2);
    expect(b.wonShare).toBe(1);
    expect(b.verdict).toBe("ok");
  });

  it("with no complete chain the boss is unproven, never hard", () => {
    const b = judgeBoss("b", [chain([loss()], "purse"), chain([loss()], "purse"), chain([loss()], "clock")], pass, 4);
    expect(b.verdict).toBe("unproven");
    expect(b.judged).toBe(0);
  });

  it("a chain that used all its tries and lost is complete, and counts", () => {
    const b = judgeBoss("b", [chain([loss(), loss(), loss(), loss()]), chain([loss(), loss(), loss(), loss()]), chain([win()])], pass, 4);
    expect(b.judged).toBe(3);
    expect(b.verdict).toBe("hard");
  });

  it("a whole verify with almost no fighting budget reports the boss as unproven with the numbers, and never as too hard", async () => {
    const spec = structuredClone(FIXTURES.side_emberwake!);
    const { report } = await verify(spec, { human: { fightSeconds: 1 } });
    expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    const note = report.issues.find((i) => i.code === "human.unproven" && i.path.startsWith("bosses["));
    expect(note, report.issues.map((i) => i.code).join(",")).toBeDefined();
    expect(note!.message).toMatch(/budget of simulated fighting time \(\d+ s for this boss\)/);
    expect(report.human!.verdict).toBe("unproven");
    expect(report.human!.bosses[0]!.verdict).toBe("unproven");
  }, 120_000);
});

describe("what the creator is told", () => {
  const spec = structuredClone(FIXTURES.side_emberwake!);
  const ref = spec.bosses[0]!.id;
  const name = spec.bosses[0]!.name;
  const ok: HumanBossResult = { ref, tries: 2, wonShare: 1, firstTryShare: 0.33, seconds: 50, hpLostPct: 70, verdict: "ok", judged: 3 };

  it("says finished only after a won playthrough", () => {
    expect(humanLine(spec, "standard", HUMAN.average, [ok], 7.3, "ok")).toBe(`Playtested for a balanced game: our average player beat ${name} on the second try and finished in about 7 minutes.`);
  });

  it("says what happened when the person gave up or got stuck, and never the word finished", () => {
    const gaveUp = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", `gave up on ${name} after 6 tries when playing the whole game`);
    expect(gaveUp).toBe(`Playtested for a balanced game: our average player beat ${name} on the second try in a test fight, but gave up on ${name} after 6 tries when playing the whole game.`);
    const stuck = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", "did not get to the end when playing it through");
    expect(stuck).not.toMatch(/finished/);
    expect(stuck).toMatch(/did not get to the end/);
  });

  it("says so when the whole game was not played for lack of time", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", "skipped");
    expect(line).not.toMatch(/finished in/);
    expect(line).toMatch(/was not played through as that player for lack of time/);
  });

  it("says so when a fight had to be made easier than written", () => {
    const line = humanLine(spec, "tough", HUMAN.practised, [{ ...ok, eased: true }], 4, "ok");
    expect(line).toBe(`Playtested for a tough game: our practised player beat ${name} on the second try and finished in about 4 minutes. ${name} was made easier than written, because that player could not beat it as written.`);
    expect(humanLine(spec, "tough", HUMAN.practised, [ok], 4, "ok")).not.toMatch(/easier than written/);
  });

  it("an unproven boss is not called beaten", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven", judged: 0 }], 0, "unproven");
    expect(line).toBe("Playtested for a balanced game: there was no time to play it through as our average player.");
  });
});
