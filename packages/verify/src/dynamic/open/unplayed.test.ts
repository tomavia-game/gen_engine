import { describe, expect, it } from "vitest";
import { SIM_ACTIVATE_FRESH, type GameSpec, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { StageWatch } from "./unplayed";
import { shortRaceIssues, unplayedIssues, type MissionRun } from "./playtest";

const spec = (stages: number): GameSpec =>
  ({ quests: [{ id: "m", title: "Job", stages: Array.from({ length: stages }, (_, i) => ({ text: `Step ${i + 1}`, objective: { type: "talk", ref: "x", to: "", n: 1 }, then: [] })) }] }) as unknown as GameSpec;

const at = (state: "inactive" | "active" | "done", stage: number): SimState => ({ quests: [{ id: "m", state, stage }] }) as unknown as SimState;

describe("StageWatch", () => {
  it("stages that began and passed within one step are unplayed; stages seen active are played", () => {
    const w = new StageWatch(spec(5), "m", at("inactive", 0));
    w.observe(at("inactive", 0));
    // Accepting the offer ran stages 1 and 2 through in the same step.
    w.observe(at("active", 2));
    w.observe(at("active", 2));
    w.observe(at("active", 3));
    // Stage 4 began and the mission passed in one step: stage 5 never showed either.
    w.observe(at("done", 4));
    expect(w.unplayed()).toEqual([0, 1, 4]);
  });

  it("a mission injected at a later stage is judged from there; abandoning starts over", () => {
    const w = new StageWatch(spec(3), "m", at("active", 1));
    w.observe(at("active", 1));
    w.observe(at("inactive", 0));
    w.observe(at("active", 0));
    w.observe(at("active", 1));
    w.observe(at("active", 2));
    w.observe(at("done", 2));
    expect(w.unplayed()).toEqual([]);
  });
});

describe("StageWatch.brief and shortRaceIssues (#248)", () => {
  const tk = (state: "inactive" | "active" | "done", stage: number, tick: number): SimState => ({ tick, quests: [{ id: "m", state, stage }] }) as unknown as SimState;

  it("stages that passed within the given ticks of beginning are brief; a stage under way at the start is not timed", () => {
    const w = new StageWatch(spec(4), "m", tk("active", 0, 0));
    w.observe(tk("active", 0, 10));
    w.observe(tk("active", 1, 20)); // stage 1 passed after 20 ticks, but it was under way when the watch began
    w.observe(tk("active", 1, 130));
    w.observe(tk("active", 2, 140)); // stage 2 was active for 120 ticks
    w.observe(tk("active", 2, 2000));
    w.observe(tk("done", 3, 2010)); // stage 3 held for long; stage 4 never showed
    expect(w.brief(300)).toEqual([1, 3]);
    expect(w.brief(60)).toEqual([3]);
  });

  it("a race stage the bot finished within seconds is an error, with every seed", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const qi = s.quests.findIndex((q) => q.stages.some((st) => st.objective.type === "race"));
    const run = (seed: number): MissionRun => ({ quest: s.quests[qi]!.id, kind: "activity", seed, order: 0, outcome: "done", seconds: 1, cpuMs: 1, deaths: 0, retries: 0, drove: 0, log: [], shortRaces: [0] }) as MissionRun;
    const out = shortRaceIssues(s, [run(1), run(2)]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ code: "playtest.open_race_short", severity: "error", path: `quests[${qi}].stages[0]` });
    expect(out[0]!.message).toMatch(/seed 1, 2/);
  });
});

describe("unplayedIssues", () => {
  it("one error per stage of a story mission or the finale, with every seed it happened on; side missions are not judged", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const story = s.quests.find((q) => q.mission?.kind === "story")!;
    const side = s.quests.find((q) => q.mission && q.mission.kind !== "story" && q.mission.kind !== "finale");
    const qi = s.quests.indexOf(story);
    const run = (quest: string, kind: MissionRun["kind"], seed: number, unplayed: number[]): MissionRun =>
      ({ quest, kind, seed, order: 0, outcome: "done", seconds: 1, cpuMs: 1, deaths: 0, retries: 0, drove: 0, log: [], unplayed }) as MissionRun;
    const runs = [run(story.id, "story", 1, [0]), run(story.id, "story", 2, [0]), ...(side ? [run(side.id, side.mission!.kind, 1, [0])] : [])];
    const out = unplayedIssues(s, runs);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ code: "playtest.open_stage_unplayed", severity: "warn", path: `quests[${qi}].stages[0]` });
    expect(out[0]!.message).toMatch(/seed 1, 2/);
  });

  it("the last stage of the finale is an error from simulation version 4 on: the game is won without it (#39); a stored older game keeps its warning", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const q = s.quests.find((x) => x.mission?.kind === "finale")!;
    const last = q.stages.length - 1;
    const runs = [{ quest: q.id, kind: "finale", seed: 1, order: 0, outcome: "won", seconds: 1, cpuMs: 1, deaths: 0, retries: 0, drove: 0, log: [], unplayed: [0, last] } as unknown as MissionRun];
    expect(unplayedIssues(s, runs).map((i) => i.severity)).toEqual(["warn", "warn"]);
    s.meta.sim = SIM_ACTIVATE_FRESH;
    expect(unplayedIssues(s, runs).map((i) => i.severity)).toEqual(["warn", "error"]);
  });
});
