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
  it("two seeds that won and one cut after a single lost attempt: only partly tested, never fine (code review 5, e4)", () => {
    // A chain is cut only after a lost attempt, so the cut seed had not won; the two that remain are the winners.
    const b = judgeBoss("b", [chain([loss(), win()]), chain([win()]), chain([loss()], "purse")], pass, 4);
    expect(b.judged).toBe(2);
    expect(b.verdict).toBe("unproven");
  });

  it("one seed wins at its fifth try and uses the purse, two are cut after one loss: unproven, not won by everyone", () => {
    const b = judgeBoss("b", [chain([loss(), loss(), loss(), loss(), win()]), chain([loss()], "purse"), chain([loss()], "purse")], HUMAN_PASS.tough, 6);
    expect(b.judged).toBe(1);
    expect(b.verdict).toBe("unproven");
  });

  it("what the complete chains call too hard stays too hard: the cut seeds had not won either", () => {
    const b = judgeBoss("b", [chain([loss(), loss(), loss(), loss()]), chain([loss(), loss(), loss(), loss()]), chain([loss()], "purse")], pass, 4);
    expect(b.verdict).toBe("hard");
  });

  it("too hard on the seeds played but not if the cut seed had won: unproven, not hard (code review 5, M1)", () => {
    // One seed won at once, one lost every try, the third was cut before its first attempt. On the two played the
    // share is 1 of 2, under the window; had the third won, 2 of 3 is inside it. Not proven too hard.
    const none: HumanFight = { ref: "b", won: false, tries: 0, attempts: [], human: new Human(HUMAN.average, 1), cut: "purse" };
    const b = judgeBoss("b", [chain([win()]), chain([loss(), loss(), loss(), loss()]), none], pass, 4);
    expect(b.judged).toBe(2);
    expect(b.verdict).toBe("unproven");
    // The same two complete chains and a third complete loss: hard.
    expect(judgeBoss("b", [chain([win()]), chain([loss(), loss(), loss(), loss()]), chain([loss(), loss(), loss(), loss()])], pass, 4).verdict).toBe("hard");
    // A cut seed counted as a win at its next try still leaves the usual try past the window: hard.
    const late = judgeBoss("b", [chain([loss(), loss(), loss(), loss()]), chain([loss(), loss(), loss(), loss()]), chain([loss(), loss(), loss()], "purse")], pass, 4);
    expect(late.verdict).toBe("hard");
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

  it("names a boss whose test fights the clock cut, and does not read as a whole game played (e12)", () => {
    const two = structuredClone(spec);
    two.bosses.push({ ...structuredClone(two.bosses[0]!), id: "second", name: "The Second" });
    expect(humanLine(two, "tough", HUMAN.practised, [ok], 0, "unproven", "", ["second"]))
      .toBe(`Playtested for a tough game: our test player (practised skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat ${name} on the second try in a test fight, but The Second was not tested with that player, and the whole game was not played through.`);
    const part: HumanBossResult = { ...ok, verdict: "unproven", judged: 1 };
    expect(humanLine(spec, "standard", HUMAN.average, [part], 0, "unproven")).toBe(`Playtested for a balanced game: ${name} was not fully tested for lack of time, and the whole game was not played through.`);
  });

  it("says one try, not one tries", () => {
    expect(humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "hard", tries: 2, wonShare: 0.33 }], 0, "hard")).toMatch(/in 1 try\b/);
  });

  it("says finished only after a won playthrough", () => {
    expect(humanLine(spec, "standard", HUMAN.average, [ok], 7.3, "ok")).toBe(`Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat ${name} on the second try and finished in about 7 minutes.`);
  });

  it("says what happened when the person gave up or got stuck, and never the word finished", () => {
    const gaveUp = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", `gave up on ${name} after 6 tries when playing the whole game`);
    expect(gaveUp).toBe(`Playtested for a balanced game: our test player (average skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat ${name} on the second try in a test fight, but gave up on ${name} after 6 tries when playing the whole game.`);
    // Played and lost, with a boss partly tested: says what happened, never "not played through" (A6).
    const both = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven", judged: 1 }], 0, "unproven", `gave up on ${name} after 6 tries when playing the whole game`);
    expect(both).toMatch(/gave up on .* when playing the whole game/);
    expect(both).not.toMatch(/not played through/);
    const stuck = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", "did not get to the end when playing it through");
    expect(stuck).not.toMatch(/finished/);
    expect(stuck).toMatch(/did not get to the end/);
  });

  it("says so when the whole game was not played for lack of time", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [ok], 0, "unproven", "skipped");
    expect(line).not.toMatch(/finished in/);
    expect(line).toMatch(/the whole game was not played through for lack of time/);
  });

  it("says so when a fight had to be made easier than written", () => {
    const line = humanLine(spec, "tough", HUMAN.practised, [{ ...ok, eased: true }], 4, "ok");
    expect(line).toBe(`Playtested for a tough game: our test player (practised skill), a simulated player that reacts later than a bot, makes mistakes and has a limited number of tries, beat ${name} on the second try and finished in about 4 minutes. ${name} was made easier than written, because that player could not beat it as written.`);
    expect(humanLine(spec, "tough", HUMAN.practised, [ok], 4, "ok")).not.toMatch(/easier than written/);
  });

  it("an unproven boss is not called beaten", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven", judged: 0 }], 0, "unproven");
    expect(line).toBe(`Playtested for a balanced game: ${name} was not fully tested for lack of time, and the whole game was not played through.`);
    expect(line).not.toMatch(/beat/);
  });

  it("names a region the test player found too hard next to the boss sentence (integration ruling 4)", () => {
    const region = spec.regions[1]!;
    const line = humanLine(spec, "tough", HUMAN.practised, [ok], 4, "ok", "", [], [], [], [{ id: region.id, falls: 4, verdict: "hard" }]);
    expect(line).toContain(`beat ${name} on the second try and that player fell 4 times in ${region.name} and finished in about 4 minutes.`);
    expect(humanLine(spec, "tough", HUMAN.practised, [ok], 4, "ok", "", [], [], [], [{ id: region.id, falls: 1, verdict: "ok" }])).not.toMatch(/fell/);
  });

  it("names the test player and what kind once, never a claim about people", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "hard", wonShare: 0 }], 0, "hard", "", ["x"]);
    expect(line.split("a simulated player").length).toBe(2);
    expect(line).toMatch(/our test player \(average skill\), a simulated player/);
    expect(line).not.toMatch(/our average player|people/);
  });

  it("says a boss shipped eased after a cut search is untested (integration ruling 1)", () => {
    const line = humanLine(spec, "standard", HUMAN.average, [{ ...ok, verdict: "unproven" }], 0, "unproven", "", [], [ref]);
    expect(line).toContain(`${name} was too hard in our last test, so we made it easier again; we ran out of time to test that version.`);
  });
});
