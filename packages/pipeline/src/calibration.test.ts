/**
 * Play data reaches verification through the host seam (calibration.ts): with no `playData`, the empty
 * file or PIPELINE_TELEMETRY=0 the verify options are the very same object; with data they carry it. And
 * the acceptance check of stream G's reader against stream H's aggregator (review item 7.4).
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EMPTY_CALIBRATION, HUMAN, PROFILE_FOR, parseCalibration, type Calibration, type PipelineHost, type VerifyOptions } from "@gen/spec";
import { calibrate, fromTelemetry, hasPlayData } from "@gen/verify";
import { playCalibration, withCalibration } from "./calibration";

const root = new URL("../../../", import.meta.url);
const committed = JSON.parse(readFileSync(new URL("telemetry/calibration.json", root), "utf8"));
const avg = HUMAN.average;

/**
 * A non-empty file of H's shape, hand-made: people a fifth slower than the profile on travel, beating
 * standard bosses late, falling more than the yardstick. Its blocks are cast in because this branch's
 * `Calibration` may not declare them yet; `raw` is the JSON a host hands over.
 */
const raw = {
  ...EMPTY_CALIBRATION, generatedAt: "2026-12-14T00:00:00.000Z", sessions: 120, games: 4,
  pace: { go: { ratio: 1.2, n: 80 } },
  bossesByDifficulty: { standard: { wonByAttempt: [0.05, 0.1, 0.15, 0.2, 0.15, 0.1, 0.05, 0.05], quit: 0.15, n: 90 } },
  fallsByDifficulty: { standard: { per10min: 1.6, n: 120 } },
};
const handMade = raw as Calibration;

const host = (o: { env?: Record<string, string>; data?: { calibration?: unknown } | null; throws?: boolean } = {}): PipelineHost => ({
  env: o.env ?? {},
  cdnBase: "",
  loadLibrary: async () => ({ version: 1, style: "", generatedAt: "", assets: [] }),
  putAsset: async () => "",
  progress: async () => {},
  requestShots: async () => null,
  ...("data" in o || o.throws
    ? {
        playData: async () => {
          if (o.throws) throw new Error("storage down");
          return o.data ?? null;
        },
      }
    : {}),
});

describe("play calibration through the host", () => {
  it("gives nothing without playData, for null, the committed (empty) file, garbage, a failure, or when switched off", async () => {
    expect(await playCalibration(host())).toBeUndefined();
    expect(await playCalibration(host({ data: null }))).toBeUndefined();
    expect(await playCalibration(host({ data: {} }))).toBeUndefined();
    expect(await playCalibration(host({ data: { calibration: committed } }))).toBeUndefined();
    expect(await playCalibration(host({ data: { calibration: EMPTY_CALIBRATION } }))).toBeUndefined();
    expect(await playCalibration(host({ data: { calibration: { v: 7, junk: true } } }))).toBeUndefined();
    expect(await playCalibration(host({ throws: true }))).toBeUndefined();
    expect(await playCalibration(host({ data: { calibration: raw }, env: { PIPELINE_TELEMETRY: "0" } }))).toBeUndefined();
  });

  it("hands on a file with data, as H's parser reads it", async () => {
    const parsed = parseCalibration(raw);
    const cal = await playCalibration(host({ data: { calibration: raw } }));
    // Until H's blocks are declared in this branch's `Calibration`, its parser drops them: nothing to hand on.
    if (hasPlayData(parsed)) expect(cal).toEqual(parsed);
    else expect(cal).toBeUndefined();
  });

  it("leaves the verify options untouched unless there is data and the caller has not chosen", () => {
    const o: VerifyOptions = { seeds: [1] };
    expect(withCalibration(o, undefined)).toBe(o);
    const off: VerifyOptions = { human: { off: true } };
    expect(withCalibration(off, handMade)).toBe(off);
    const own: VerifyOptions = { human: { calibration: EMPTY_CALIBRATION } };
    expect(withCalibration(own, handMade)).toBe(own);
    const stat: VerifyOptions = { staticOnly: true };
    expect(withCalibration(stat, handMade)).toBe(stat);
    expect(withCalibration({ seeds: [1], human: { seeds: 2 } }, handMade)).toEqual({ seeds: [1], human: { seeds: 2, calibration: handMade } });
  });
});

describe("stream H's calibration file, read by the human model (acceptance 7.4)", () => {
  it("a hand-made file of H's shape moves the profile the right way; the empty file moves nothing", () => {
    const p = calibrate(avg, "standard", handMade);
    expect(p.detour).toBeCloseTo(avg.detour * 1.2, 9);
    expect(p.learnExposures).toBeGreaterThan(avg.learnExposures);
    expect(p.timingSd).toBeGreaterThan(avg.timingSd);
    expect(calibrate(avg, "standard", EMPTY_CALIBRATION)).toBe(avg);
    expect(calibrate(avg, "standard", parseCalibration(committed))).toBe(avg);
  });

  // H commits a sample made by its aggregator; until it exists this is skipped.
  const sample = new URL("packages/telemetry/src/aggregate/fixtures/calibration.sample.json", root);
  it.skipIf(!existsSync(sample))("H's aggregator sample file moves a profile number", () => {
    const cal = parseCalibration(JSON.parse(readFileSync(sample, "utf8")));
    expect(hasPlayData(cal)).toBe(true);
    const moved = (["relaxed", "standard", "tough"] as const).some((d) => calibrate(HUMAN[PROFILE_FOR[d]], d, cal) !== HUMAN[PROFILE_FOR[d]]);
    expect(moved).toBe(true);
  });
});

/*
 * Stream H's aggregator itself on synthetic sessions (`buildCalibration` from @gen/telemetry and
 * `synthSessions` from @gen/telemetry/aggregate/testing). Until H's branch is merged here those modules
 * are absent and this block is skipped. (@gen/verify cannot import @gen/telemetry: telemetry depends on verify.)
 */
const load = async (p: string) => import(/* @vite-ignore */ p).catch(() => null);
const tel = await load("@gen/telemetry");
const testing = await load("@gen/telemetry/aggregate/testing");
const haveAggregator = typeof tel?.buildCalibration === "function" && typeof tel?.foldBatch === "function" && typeof testing?.synthSessions === "function";

describe.skipIf(!haveAggregator)("stream H's aggregator output, read by the human model", () => {
  const NOW = Date.UTC(2026, 11, 14, 12);
  // Side-view standard games, 40 synthetic people each; the boss is won at a 30% chance per attempt.
  const game = (n: number) => ({
    id: `sidegame0${n}`, kind: "side", diff: "standard",
    quests: [{ id: "q_go", main: true, stages: [{ k: "reach", medianS: 60 }, { k: "reach", medianS: 90 }] }],
    boss: { ref: "boss_one", winP: 0.3, medianWinS: 70, patience: 6 },
  });
  // Built inside the tests: a skipped describe still runs its body. Each session is a different person's
  // (`newSender` on its first batch, as the route stores it): the aggregator uses a game only from
  // TELEMETRY_LIMITS.minPeopleForConfidence people, so sessions with no person behind them calibrate nothing.
  const accs = () => [1, 2, 3, 4].map((n) => {
    const a = tel!.newGameAcc(game(n).id);
    for (const b of testing!.synthSessions(game(n), 40, 500 + n)) tel!.foldBatch(a, b, { newSender: b.seq === 0 });
    return a;
  });

  it("sessions with no person counted behind them calibrate nothing (the people floor)", () => {
    const unowned = [1, 2, 3, 4].map((n) => {
      const a = tel!.newGameAcc(game(n).id);
      for (const b of testing!.synthSessions(game(n), 40, 500 + n)) tel!.foldBatch(a, b);
      return a;
    });
    expect(fromTelemetry(tel!.buildCalibration(unowned, {}, NOW), "standard")).toBeUndefined();
  });

  it("moves the average profile the right way: slower to learn a boss people win late", () => {
    const file: Calibration = tel!.buildCalibration(accs(), {}, NOW);
    expect(fromTelemetry(file, "standard")).toBeDefined();
    const p = calibrate(avg, "standard", file);
    expect(p).not.toBe(avg);
    expect(p.learnExposures).toBeGreaterThan(avg.learnExposures);
  });

  it("the aggregator's output with no sessions moves nothing", () => {
    const empty: Calibration = tel!.buildCalibration([], {}, NOW);
    expect(hasPlayData(empty)).toBe(false);
    expect(calibrate(avg, "standard", empty)).toBe(avg);
  });
});
