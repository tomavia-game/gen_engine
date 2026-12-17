import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { CostMeter } from "../providers/cost";
import { Pace } from "../providers/pace";
import { SUBQ_PROFILE } from "../providers/subq";
import { prepareRun, PipelineError, runPipelineDetailed } from "../run";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import type { IntakeState } from "../authoring/axes";
import { intake } from "./intake";
import { decide, DEFAULT_WALL_MS, paceLine, projectSeconds, SLOW_FAIL, SLOW_FAIL_CODE, SLOW_OPEN_CHANGE, wallMs } from "./pace-plan";

const at = (tokS: number) => {
  const p = new Pace({ tunedTokS: SUBQ_PROFILE.pace!.tunedTokS, assumedTokS: SUBQ_PROFILE.pace!.assumedTokS, maxFactor: SUBQ_PROFILE.pace!.maxFactor });
  p.record({ tokens: tokS * 100, ms: 100_000 });
  return p;
};

describe("what fits before the wall", () => {
  it("projects the measured runs of 2026-12-03 at the tuned pace", () => {
    expect(projectSeconds("regional", 140)).toBeGreaterThan(250);
    expect(projectSeconds("regional", 140)).toBeLessThan(360);
    expect(projectSeconds("open", 140)).toBeGreaterThan(580);
    expect(projectSeconds("open", 140)).toBeLessThan(780);
    expect(projectSeconds("regional", 55, ["brief"])).toBeLessThan(projectSeconds("regional", 55));
  });
  it("keeps the open world at the tuned pace", () => {
    expect(decide("open", at(140), 30_000, DEFAULT_WALL_MS).plan).toBe("open");
    expect(decide("regional", at(140), 30_000, DEFAULT_WALL_MS).plan).toBe("regional");
  });
  it("makes an open world regional at today's pace, and says why in the log line", () => {
    const p = at(55);
    const d = decide("open", p, 30_000, DEFAULT_WALL_MS);
    expect(d.plan).toBe("regional");
    expect(d.openS).toBeGreaterThan(d.leftS);
    expect(paceLine(d, p, 3, "open", true)).toMatch(/^\[models\] subq pace=55 tok\/s scale=2\.5 open=3 plan=regional \(open world would need ~\d+ s, \d+ s left\)$/);
  });
  it("fails early when even a regional game cannot finish", () => {
    expect(decide("regional", at(30), 30_000, DEFAULT_WALL_MS).plan).toBe("fail");
    expect(decide("open", at(30), 30_000, DEFAULT_WALL_MS).plan).toBe("fail");
    // Time already spent counts against the wall.
    expect(decide("regional", at(55), 400_000, DEFAULT_WALL_MS).plan).toBe("fail");
  });
  it("makes what was asked while nothing is measured", () => {
    const p = new Pace({ tunedTokS: 140, assumedTokS: 60 });
    expect(decide("open", p, 0, DEFAULT_WALL_MS).plan).toBe("open");
  });
  it("reads PIPELINE_WALL_MS, ignoring nonsense", () => {
    expect(wallMs({})).toBe(900_000);
    expect(wallMs({ PIPELINE_WALL_MS: "1200000" })).toBe(1_200_000);
    expect(wallMs({ PIPELINE_WALL_MS: "5" })).toBe(900_000);
  });
});

describe("a Savant run decides before the brief", () => {
  async function openState(clock: VirtualClock, meter: CostMeter, models: FakeModels): Promise<IntakeState> {
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } });
    const i = await intake("an open-world city where a bike courier works for two rival crews", h.host, { models, meter, clock });
    return i.state as IntakeState;
  }
  const setup = async (tokS?: number, env: Record<string, string> = {}) => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(OPEN_FIXTURES.open_saltmarrow!, clock, meter);
    const state = await openState(clock, meter, models);
    const p = tokS ? at(tokS) : undefined;
    const lines: string[] = [];
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1", MODEL_PRESET: "savant", ...env } });
    const input = { jobId: "j", gameId: "g", prompt: "p", answers: {}, intake: { ...state, ...(p ? { pace: p.snapshot() } : {}) }, seed: 1 };
    return { run: () => prepareRun(input, h.host, { models, meter, clock, log: (l) => lines.push(l) }), lines, progress: h.progress, state };
  };

  it("keeps the open world at the tuned pace, with no note", async () => {
    const s = await setup(140);
    expect(s.state.axes.genre).toBe("city_sandbox");
    const { run, changes, deadline } = await s.run();
    expect(run.open).toBe("city");
    expect(changes).toEqual([]);
    expect(s.lines.find((l) => l.startsWith("[models] subq pace="))).toMatch(/plan=open$/);
    // The tuned pace stretches nothing: the profile's deadline for an open world.
    expect(deadline.totalMs).toBe(Math.round(360_000 * SUBQ_PROFILE.deadlineScale));
  });
  it("makes it regional at a slow pace, and tells the creator the way PIPELINE_OPEN_WORLD=0 does", async () => {
    const s = await setup(55);
    const { run, changes, state, deadline } = await s.run();
    expect(run.open).toBeUndefined();
    expect(run.axes.genre).toBe("top_down_adventure");
    expect(changes).toEqual([SLOW_OPEN_CHANGE]);
    expect(run.notes.some((n) => /open world \(city\) requested but the text model ran at 55 output tokens a second/.test(n))).toBe(true);
    expect(s.progress.some((u) => /smaller game with regions/.test(u.note ?? ""))).toBe(true);
    expect(state.slowRegional).toBe(true);
    // The regional deadline, stretched by the slow pace, inside the wall.
    expect(deadline.totalMs).toBeGreaterThan(Math.round(170_000 * SUBQ_PROFILE.deadlineScale));
    expect(deadline.totalMs).toBeLessThanOrEqual(900_000 - 60_000 - 30_000 - 30_000);
  });
  it("builds the regional game and puts the line in the job's changes", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(OPEN_FIXTURES.open_saltmarrow!, clock, meter);
    const state = await openState(clock, meter, models);
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1", MODEL_PRESET: "savant" } });
    const input = { jobId: "j", gameId: "g", prompt: "p", answers: {}, intake: { ...state, pace: at(55).snapshot() }, seed: 1 };
    const { output, debug } = await runPipelineDetailed(input, h.host, { models, meter, clock, log: () => {}, stopAfter: "static" });
    expect(output.bundle.spec.open).toBeUndefined();
    expect(output.bundle.spec.meta.view).toBe("top");
    expect(models.calls).not.toContain("story");
    expect(output.changes).toEqual([SLOW_OPEN_CHANGE]);
    expect(debug.notes.join("\n")).toMatch(/made a regional top-view adventure/);
  });
  it("fails early with the plain message when nothing fits", async () => {
    const s = await setup(25);
    await expect(s.run()).rejects.toThrow(PipelineError);
    await expect(s.run()).rejects.toThrow(SLOW_FAIL);
    expect(s.lines.some((l) => /plan=fail/.test(l))).toBe(true);
  });
  it("the stop carries its own code and sentence, so the server tells the creator why and what to do (issue #267)", async () => {
    const s = await setup(25);
    const err = await s.run().then(() => null, (e: unknown) => e);
    expect(err).toBeInstanceOf(PipelineError);
    expect((err as PipelineError).detail).toMatchObject({ code: SLOW_FAIL_CODE, reason: SLOW_FAIL });
    expect(SLOW_FAIL).toMatch(/switch off SubQ Savant/);
  });
  it("measures the pace first when intake measured nothing, and goes on when that fails", async () => {
    const s = await setup(undefined);
    const { run } = await s.run();
    expect(run.open).toBe("city");
    expect(s.lines.some((l) => /\(assumed\)/.test(l))).toBe(true);
  });
  it("does nothing of this for the default models", async () => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(OPEN_FIXTURES.open_saltmarrow!, clock, meter);
    const state = await openState(clock, meter, models);
    const lines: string[] = [];
    const h = fakeHost({ env: { PIPELINE_OPEN_WORLD: "1", PIPELINE_NO_IMAGES: "1" } });
    const { run, deadline, pace } = await prepareRun({ jobId: "j", gameId: "g", prompt: "p", answers: {}, intake: { ...state, pace: at(30).snapshot() }, seed: 1 }, h.host, { models, meter, clock, log: (l) => lines.push(l) });
    expect(run.open).toBe("city");
    expect(pace).toBeUndefined();
    expect(deadline.totalMs).toBe(360_000);
    expect(lines.filter((l) => l.startsWith("[models]"))).toEqual([]);
  });
});
