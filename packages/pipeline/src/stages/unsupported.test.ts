/**
 * Kinds of game the engine cannot make are said so before the build (issue #8): the cheap
 * check, the design sheet it changes, and the note the run leaves in the job's report.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";
import { runPipelineDetailed } from "../run";
import type { IntakeState } from "../authoring/axes";
import { intake } from "./intake";
import { unsupportedRequest } from "./unsupported";

const SPEC = FIXTURES.top_lanternfox!;

async function runIntake(prompt: string, genre?: string) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => fakeIntake("top", {}, genre) } });
  return intake(prompt, fakeHost().host, { models, meter, clock });
}

describe("unsupportedRequest: the cheap check", () => {
  it("flags kinds of game the engine cannot make", () => {
    for (const [prompt, asked] of [
      ["a tower defense game: place and upgrade turrets along a winding path to stop 10 waves of robots", "tower defense"],
      ["Tower-defence with wizards guarding a castle gate", "tower defense"],
      ["build turrets to hold off the alien swarm", "tower defense"],
      ["a cosy match-3 about a bakery", "match-3 puzzles"],
      ["a roguelike deckbuilder in a haunted library", "card games"],
      ["a rhythm game where a frog drums on lily pads", "rhythm games"],
      ["a kart racing game with bananas", "racing games"],
      ["a real-time strategy game about ant colonies", "strategy games"],
      ["a fighting game with sumo robots", "fighting games"],
      ["a football game played by penguins", "sports games"],
    ] as const) {
      expect(unsupportedRequest(prompt)?.asked, prompt).toBe(asked);
    }
  });

  it("leaves games it can make alone", () => {
    for (const prompt of [
      "a fox courier in a haunted marsh",
      "defend the lighthouse tower from waves of crabs",
      "a robot gardener on the moon who fights weeds",
      "an open world crime city where you steal cars and race for money",
      "a knight explores a dungeon full of traps and keys",
      "a cat keeps the lighthouse lamp lit through a stormy night",
      "not a tower defense: an arena where you fight the robot waves yourself",
      "a test game",
    ]) {
      expect(unsupportedRequest(prompt), prompt).toBeNull();
    }
  });
});

describe("intake: an unsupported genre is told to the creator before the build", () => {
  const PROMPT = "a tower defense game: place and upgrade turrets along a winding path to stop 10 waves of robots";

  it("leads the sheet with the notice and offers the closest games as the first question", async () => {
    const r = await runIntake(PROMPT, "twin_stick_shooter");
    expect(r.ok).toBe(true);
    expect(r.notice).toMatch(/^We can't make tower defense yet: there is no placing and upgrading towers along a path\. The closest we can make is "/);
    expect(r.summary).not.toMatch(/We can't make/);
    const q = r.questions[0]!;
    expect(q.id).toBe("genre");
    expect(q.text).toMatch(/We can't make tower defense yet/);
    expect(q.options.map((o) => o.id)).toEqual(["survivor_arena", "twin_stick_shooter"]);
    expect(q.default).toBe("twin_stick_shooter");
    expect(q.advanced).toBeUndefined();
    expect(r.questions.filter((x) => x.id === "genre")).toHaveLength(1);
    expect((r.state as IntakeState).unsupported?.asked).toBe("tower defense");
  });

  it("a guess outside the closest games moves to the closest", async () => {
    const r = await runIntake(PROMPT, "action_platformer");
    const s = r.state as IntakeState;
    expect(s.choice.genre).toBe("survivor_arena");
    expect(s.axes.genre).toBe("survivor_arena");
    expect(r.questions[0]!.default).toBe("survivor_arena");
  });

  it("a supported prompt gets no notice and no state flag", async () => {
    const r = await runIntake("a fox courier in a haunted marsh");
    expect(r.summary).not.toMatch(/We can't make/);
    expect(r.notice).toBeUndefined();
    expect((r.state as IntakeState).unsupported).toBeUndefined();
  });

  it("the run records the substitution in the job's report and tells the brief", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => fakeIntake("top", {}, "twin_stick_shooter") } });
    const h = fakeHost();
    const i = await intake(PROMPT, h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt: PROMPT, answers: { genre: "twin_stick_shooter" }, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
    const notes = r.output.report.issues.filter((x) => x.code === "pipeline.note").map((x) => x.message);
    expect(notes.some((n) => /asked for tower defense, which this engine cannot make yet/.test(n))).toBe(true);
    const brief = models.requests.find((q) => q.label === "brief")!;
    expect(brief.user).toMatch(/asks for tower defense, which this engine cannot make/);
  }, 120_000);
});
