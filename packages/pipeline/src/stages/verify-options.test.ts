/**
 * The options of every full verification a job runs (verify-options.ts; code review 5, e13, h9 and h11): the human
 * stage's clock cannot carry a late run past what run.ts reserved before the wall, and a revision's proof is verified
 * with the same clock, switch and calibration as a build.
 */
import { describe, expect, it, vi } from "vitest";
import { EMPTY_CALIBRATION, type GameSpec, type VerifyOptions, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { Deadline, type Clock } from "../util/clock";
import { REGIONAL_BUDGET, OPEN_BUDGET, WALL_SLACK_MS } from "../util/budget";
import type { Run } from "./context";

const seen: VerifyOptions[] = [];
vi.mock("../adapters/verify", () => ({
  playtestsAvailable: () => true,
  textFinder: () => [],
  runVerify: async (spec: GameSpec, options: VerifyOptions = {}): Promise<{ spec: GameSpec; report: VerifyReport }> => {
    seen.push(options);
    return { spec, report: { ok: true, issues: [], playtests: [], balance: {}, checklist: [], ms: 0 } };
  },
}));

const { fullVerifyOptions, humanClockMs, HUMAN_CLOCK_FLOOR_MS } = await import("./verify-options");
const { proveDirect } = await import("../revise/direct");

const clockAt = () => {
  let t = 0;
  const clock: Clock = { now: () => t, sleep: async (ms) => void (t += ms) };
  return { clock, set: (ms: number) => void (t = ms) };
};

const data = {
  ...EMPTY_CALIBRATION, generatedAt: "2026-12-14T00:00:00.000Z", sessions: 120, games: 4,
  pace: { go: { ratio: 1.2, n: 80 } },
};

function runAt(elapsedMs: number, env: Record<string, string> = {}, open = false) {
  const c = clockAt();
  const budget = open ? OPEN_BUDGET : REGIONAL_BUDGET;
  const deadline = new Deadline(c.clock, budget.deadlineMs);
  c.set(elapsedMs);
  return {
    clock: c.clock, deadline, ...(open ? { open: "city" } : {}), timings: {}, notes: [], log: () => {}, progress: async () => {},
    host: { env, playData: async () => ({ calibration: data }) },
  } as unknown as Run;
}

describe("the human stage's clock on a full verification", () => {
  it("is what is left of the deadline and half the grace, as before, while the deadline holds", () => {
    expect(humanClockMs(runAt(100_000))).toBe(70_000 + REGIONAL_BUDGET.ladderGraceMs / 2);
  });

  it("past the deadline counts down to half the grace, then holds the floor (it was half the grace in full at any lateness)", () => {
    const d = REGIONAL_BUDGET.deadlineMs;
    expect(humanClockMs(runAt(d + 10_000))).toBe(REGIONAL_BUDGET.ladderGraceMs / 2 - 10_000);
    expect(humanClockMs(runAt(d + REGIONAL_BUDGET.ladderGraceMs - 1_000))).toBe(HUMAN_CLOCK_FLOOR_MS);
  });

  it("never carries a full run the ladder may still start past the end of the grace plus the floor, which fits the slack run.ts keeps", () => {
    for (const [budget, open] of [[REGIONAL_BUDGET, false], [OPEN_BUDGET, true]] as const) {
      const end = budget.deadlineMs + budget.ladderGraceMs;
      // The ladder starts no full run once its grace is over: every start from 0 to the end of the grace.
      for (let at = 0; at <= end; at += 1_000) {
        expect(at + humanClockMs(runAt(at, {}, open))).toBeLessThanOrEqual(Math.max(budget.deadlineMs + budget.ladderGraceMs / 2, at + HUMAN_CLOCK_FLOOR_MS));
        expect(at + humanClockMs(runAt(at, {}, open))).toBeLessThanOrEqual(end + HUMAN_CLOCK_FLOOR_MS);
      }
    }
    expect(HUMAN_CLOCK_FLOOR_MS).toBeLessThan(WALL_SLACK_MS);
  });
});

describe("full-verification options", () => {
  it("carry the clock, the calibration from play data and the host's switches", async () => {
    const o = await fullVerifyOptions(runAt(100_000));
    expect(o.human?.clockMs).toBe(100_000);
    expect(o.human?.calibration?.sessions).toBe(120);
    expect((await fullVerifyOptions(runAt(0, { PIPELINE_HUMAN: "0" }))).human?.off).toBe(true);
    expect((await fullVerifyOptions(runAt(0, { PIPELINE_TELEMETRY: "0" }))).human?.calibration).toBeUndefined();
    expect(await fullVerifyOptions(runAt(0), { staticOnly: true })).toEqual({ staticOnly: true });
  });

  it("a revision's direct proof verifies in full with them (it passed no options before)", async () => {
    seen.length = 0;
    const spec = structuredClone(FIXTURES.side_emberwake!);
    await proveDirect(runAt(100_000), spec, spec, { balance: {}, bias: {}, carried: {}, balanced: true });
    const full = seen.filter((o) => !o.staticOnly);
    expect(full).toHaveLength(1);
    expect(full[0]!.human?.clockMs).toBe(100_000);
    expect(full[0]!.human?.calibration?.sessions).toBe(120);
  });
});
