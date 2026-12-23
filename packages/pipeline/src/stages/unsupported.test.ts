/**
 * Kinds of game the engine cannot make are said so before the build (issue #8): the cheap
 * check, the design sheet it changes, and the note the run leaves in the job's report.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { CostMeter } from "../providers/cost";
import { FakeModels, VirtualClock, fakeHost, fakeIntake } from "../testing/fake";
import { runPipelineDetailed } from "../run";
import type { IntakeState } from "../authoring/axes";
import { intake } from "./intake";
import { missingMoves, movesNotice, unsupportedNotice, unsupportedRequest } from "./unsupported";

const SPEC = FIXTURES.top_lanternfox!;

async function runIntake(prompt: string, genre?: string, view: "top" | "side" = "top") {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(SPEC, clock, meter, { answers: { intake: () => fakeIntake(view, {}, genre) } });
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
    expect(r.notice).toMatch(/^We can't make tower defense yet: that takes placing and upgrading towers along a path, which this engine does not have\. The closest we can make is "/);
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

  it("a mystery is made in part: a plain notice before anything is spent, the genre and the state unchanged (#101)", async () => {
    const pearls = "A detective mystery with no fighting at all. I am an inspector snowed in at a seaside hotel where the owner's pearl necklace has vanished. Question six guests, search their rooms for clues, and accuse one of them.";
    const r = await runIntake(pearls, "story_adventure");
    expect(r.notice).toBe("A mystery is made as a story adventure. Questioning someone is talking to them and choosing what to say, and clues are items you find and show or hand over. There is no evidence board, and the ending is a win or a loss.");
    expect((r.state as IntakeState).unsupported).toBeUndefined();
    expect((r.state as IntakeState).choice.genre).toBe("story_adventure");
    expect((await runIntake("not a mystery: a fox courier in a haunted marsh")).notice).toBeUndefined();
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

describe("the notice reads as a sentence for every kind that cannot be made (issue #270)", () => {
  // One plain request per kind in the list; "there is no a race track" was the notice for the fifth.
  const ASKS = ["a tower defense game", "a match-3 game", "a card game", "a rhythm game", "a racing game", "a strategy game", "a fighting game", "a football game"];
  it("says what the kind takes, with no article after \"no\"", () => {
    const seen = new Set<string>();
    for (const ask of ASKS) {
      const u = unsupportedRequest(ask);
      expect(u, ask).not.toBeNull();
      seen.add(u!.asked);
      const line = unsupportedNotice(u!, u!.closest[0]!);
      expect(line, ask).toContain(`We can't make ${u!.asked} yet: that takes ${u!.missing}, which this engine does not have. The closest we can make is "`);
      expect(line, ask).not.toMatch(/\bno an? \b/);
    }
    expect(seen.size).toBe(ASKS.length);
  });
});

describe("moves the engine lacks are said before anything is spent (#294)", () => {
  const ROOFTOP = (JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/data/rooftop-post/config.json", import.meta.url)), "utf8")) as { prompt: string }).prompt;
  const names = (prompt: string, view: "top" | "side" = "side", open = false) => missingMoves(prompt, view, open).map((m) => m.name);

  it("Rooftop Post names the moves it lacks and what stands in for them", async () => {
    const r = await runIntake(ROOFTOP, "precision_platformer", "side");
    expect(r.notice).toBe("This engine does not have every move you asked for. Missing in a game seen from the side: sprint, slide and swing. The closest to sprint and slide is a dash. The closest to swing is a glide or a double jump.");
    expect(r.notice!.length).toBeLessThanOrEqual(400);
  });

  it("a move turned down, a move the engine has and other uses of the words give none", async () => {
    for (const ok of [
      "A platformer with no swinging, only running.", "Run and jump over the rooftops, no sliding or swinging.", "Without jumping, sliding or swinging, cross the city.",
      "I wall jump and dash up a tower.", "wall jumps, a mid-air dash, swinging pendulums, spinning gears and falling platforms",
      "Dash and swing my sword at the bandits.", "A slide puzzle in an old house.", "Jump, swing a hammer and glide.",
      "Slide down walls and jump off them.", "Lanterns swinging in the wind over a quiet town.", "Sprint through the city.",
    ]) expect(names(ok), ok).toEqual([]);
    expect((await runIntake("I wall jump and dash up a clock tower.", "precision_platformer", "side")).notice).toBeUndefined();
  });

  it("finds them however they are asked for", () => {
    expect(names("Swing across the canyon on vines.")).toEqual(["swing"]);
    expect(names("A ninja with a grappling hook.")).toEqual(["grappling hook"]);
    expect(names("I can jump, wall run and power slide.")).toEqual(["slide", "wall run"]);
    expect(names("No swinging from ropes, but I slide under the pipes.")).toEqual(["slide"]);
  });

  it("offers only what the view has", () => {
    expect(names("Sprint, slide and roll through the woods.", "top")).toEqual(["slide"]);
    expect(movesNotice("Swing over the gaps.", "top")).toContain("Nothing it has comes close to swing.");
    expect(movesNotice("Swing between the rooftops.", "top", true)).toContain("Missing in an open world: swing. The closest to swing is a leap over small gaps.");
  });

  it("the brief is told not to use the missing moves' words", async () => {
    const brief = async (prompt: string) => {
      const clock = new VirtualClock();
      const meter = new CostMeter();
      const models = new FakeModels(SPEC, clock, meter);
      const h = fakeHost();
      const i = await intake(prompt, h.host, { models, meter, clock });
      await runPipelineDetailed({ jobId: "j", gameId: "g", prompt, answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock, stopAfter: "static" });
      return models.requests.find((q) => q.label === "brief")!.user;
    };
    expect(await brief(ROOFTOP)).toMatch(/moves this engine does not have: .*slide and swing/);
    expect(await brief("a fox courier in a haunted marsh")).not.toMatch(/moves this engine does not have/);
  }, 120_000);
});
