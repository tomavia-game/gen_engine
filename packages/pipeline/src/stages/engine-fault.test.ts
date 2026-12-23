import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec, type Issue, type PlaytestResult, type VerifyOptions, type VerifyReport } from "@gen/spec";
import { Bot } from "../../../verify/src/dynamic/bot";
import { decompile } from "../compile/decompile";
import { PipelineError } from "../errors";
import { CostMeter } from "../providers/cost";
import type { Models } from "../providers/types";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { Deadline, type Clock } from "../util/clock";
import type { Run, Sections } from "./context";
import { ENGINE_FAULT, ENGINE_FAULT_REASON, engineFault } from "./engine-fault";

type Played = { spec: GameSpec; report: VerifyReport };
let played: number[] = [];
let stand: ((spec: GameSpec, report: VerifyReport) => VerifyReport) | null = null;

vi.mock("../adapters/verify", async (orig) => {
  const real = await orig<typeof import("../adapters/verify")>();
  return {
    ...real,
    runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<Played> => {
      if (options.staticOnly) return real.runVerify(spec, options);
      played.push(spec.meta.seed);
      if (!stand) return real.runVerify(spec, options);
      const r = await real.runVerify(spec, { staticOnly: true });
      return { spec: r.spec, report: stand(r.spec, r.report) };
    },
  };
});

const { runPipelineDetailed } = await import("../run");
const { intake } = await import("./intake");
const { verifyAndRepair } = await import("./repair");

afterEach(() => {
  played = [];
  stand = null;
  vi.restoreAllMocks();
});

const breakBot = (when: (seed: number) => boolean) => {
  const proto = Bot.prototype as unknown as { decideAndStep(): string | null; sim: { state: { player: unknown } }; opts: { seed: number } };
  const orig = proto.decideAndStep;
  vi.spyOn(proto, "decideAndStep").mockImplementation(function (this: typeof proto) {
    if (when(this.opts.seed)) throw new TypeError("the test player broke on purpose");
    return orig.call(this);
  });
};

async function make() {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(FIXTURES.side_emberwake!, clock, meter, {});
  const h = fakeHost({});
  const i = await intake("a test game", h.host, { models, meter, clock });
  const input = { jobId: "j", gameId: "g", prompt: "a test game", answers: {}, intake: i.state, seed: 7 };
  return { models, out: await runPipelineDetailed(input, h.host, { models, meter, clock }).then((r) => ({ r, e: null }), (e: unknown) => ({ r: null, e: e as PipelineError })) };
}

const issue = (code: string, path = ""): Issue => ({ code, severity: "error", path, message: `${code} said so` });
const row = (outcome: PlaytestResult["outcome"], questsDone: string[] = []): PlaytestResult =>
  ({ seed: 1, skill: "mid", outcome, seconds: 1, deaths: 0, kills: 0, damageTaken: 0, questsDone, regionsVisited: [], bossFights: {}, ...(outcome === "error" ? { error: "x is undefined\n    at Bot.run (bot.ts:1:1)" } : {}) });
const report = (issues: Issue[], playtests: PlaytestResult[]): VerifyReport => ({ ok: false, issues, playtests, balance: {}, checklist: [], ms: 0 });

describe("a crash of our own test player (#293)", () => {
  it("is told from a level that is too hard", () => {
    expect(engineFault(report([issue("playtest.bot_error")], [row("error")]))).toBe(true);
    expect(engineFault(report([issue("playtest.bot_error"), issue("balance.failed")], [row("error")]))).toBe(true);
    expect(engineFault(report([issue("verify.stage_failed")], []))).toBe(true);
    expect(engineFault(report([issue("playtest.softlock")], [row("softlock")]))).toBe(false);
    expect(engineFault(report([issue("playtest.softlock"), issue("verify.stage_failed")], [row("softlock")]))).toBe(false);
    expect(engineFault(report([], [row("won")]))).toBe(false);
  });

  it("stops the build after one other world, says the fault is ours, and keeps the message and the stack", async () => {
    breakBot(() => true);
    const { out, models } = await make();
    expect(out.e).toBeInstanceOf(PipelineError);
    const d = out.e!.detail!;
    expect(played).toHaveLength(2);
    expect(new Set(played).size).toBe(2);
    expect(d.tried).toEqual([]);
    expect(d.code).toBe(ENGINE_FAULT);
    expect(d.reason).toBe(ENGINE_FAULT_REASON);
    expect(out.e!.message).toBe(ENGINE_FAULT_REASON);
    expect(out.e!.message).not.toMatch(/could not make|shorter|easier|playable/);
    expect(d.stage).toBe("repair");
    expect(d.issues!.join("\n")).toMatch(/playtest\.bot_error/);
    expect(d.crashes![0]).toMatchObject({ stage: "playtest", message: "the test player broke on purpose" });
    expect(d.crashes![0]!.frames[0]).toMatch(/^at .*engine-fault\.test\.ts/);
    expect(models.requests.some((q) => /^repair_/.test(q.label))).toBe(false);
  }, 180_000);

  it("ships the game when the other world is played and won, and the record still holds the crash", async () => {
    breakBot((seed) => seed === played[0]);
    const { out } = await make();
    expect(out.e).toBeNull();
    const { output, debug } = out.r!;
    expect(output.report.ok).toBe(true);
    expect(output.bundle.spec.meta.seed).toBe(played[played.length - 1]);
    expect(output.bundle.spec.meta.seed).not.toBe(played[0]);
    expect(debug.repair.ladder.path).toBe("code");
    expect(debug.crashes![0]!.message).toBe("the test player broke on purpose");
  }, 180_000);
});

describe("a crash of the test player in an open world (#293)", () => {
  const noModels = { json: async () => { throw new Error("no models"); }, routing: () => ({ notes: [] }) } as unknown as Models;
  const clock: Clock = { now: () => 0, sleep: async () => {} };
  const ladder = () => {
    const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const d = decompile(spec);
    const run = {
      host: { env: {} }, models: noModels, meter: new CostMeter(), clock, deadline: new Deadline(clock, 1_200_000),
      prompt: "", gameId: "crash", seed: spec.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes: [], progress: async () => {}, open: spec.open!.family,
    } as unknown as Run;
    return verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open } as Sections)
      .then((r) => ({ r, e: null }), (e: unknown) => ({ r: null, e: e as PipelineError }));
  };
  const story = (s: GameSpec) => s.quests.filter((q) => q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")).map((q) => q.id);

  it("stops after one other world when no mission could be played", async () => {
    stand = (s, r) => ({ ...r, issues: [...r.issues, issue("playtest.open_bot_error")], playtests: story(s).map(() => row("error")) });
    const { e } = await ladder();
    expect(played).toHaveLength(2);
    expect(e!.detail!.code).toBe(ENGINE_FAULT);
    expect(e!.message).toBe(ENGINE_FAULT_REASON);
  }, 180_000);

  it("cuts the one mission it crashes in when the others were won", async () => {
    const third = story(parseSpec(OPEN_FIXTURES.open_saltmarrow!))[2]!;
    stand = (s, r) => {
      const broke = story(s).includes(third);
      return { ...r, issues: [...r.issues, ...(broke ? [issue("playtest.open_bot_error")] : [])], playtests: story(s).map((q) => (q === third ? row("error") : row("won", [q]))) };
    };
    const { r, e } = await ladder();
    expect(e).toBeNull();
    expect(played).toHaveLength(3);
    expect(story(r!.spec)).not.toContain(third);
  }, 180_000);
});
