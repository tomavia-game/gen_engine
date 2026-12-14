import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  EMPTY_CALIBRATION, HUMAN, HUMAN_CALIBRATION, HUMAN_FALLS_PER_10MIN, HUMAN_PASS, parseCalibration, type Calibration, type HumanProfile,
} from "@gen/spec";
import {
  applyCalibration, calibrate, calibrationNote, calibrationShift, fromTelemetry, hasPlayData, meanTries, paceFactor, statsPaceFactor,
  type CalibrationBlocks, type PlayStats,
} from "./calibrate";

const N = HUMAN_CALIBRATION.minSamples;
const MAX = HUMAN_CALIBRATION.maxShift;
const cal = (o: Partial<PlayStats> = {}): PlayStats => ({ version: 1, sessions: 100, pace: {}, bosses: {}, falls: {}, ...o });
const avg = HUMAN.average;
/** Keys whose values differ between two profiles. */
const moved = (a: HumanProfile, b: HumanProfile) => (Object.keys(a) as (keyof HumanProfile)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();

describe("applyCalibration (the rules)", () => {
  it("returns the very same profile with no calibration, an empty one, or only thin entries", () => {
    expect(applyCalibration(avg, "standard")).toBe(avg);
    expect(applyCalibration(avg, "standard", cal())).toBe(avg);
    const thin = cal({ pace: { go: { ratio: 1.4, n: N - 1 } }, bosses: { standard: { wonByAttempt: [0.1], quit: 0.5, n: N - 1 } }, falls: { standard: { per10min: 5, n: 2 } } });
    expect(applyCalibration(avg, "standard", thin)).toBe(avg);
    // Neutral entries (people exactly as the profile) change nothing either.
    expect(applyCalibration(avg, "standard", cal({ pace: { go: { ratio: 1, n: N } } }))).toBe(avg);
  });

  it("never changes the profile it was given", () => {
    const before = JSON.stringify(avg);
    applyCalibration(avg, "standard", cal({ pace: { go: { ratio: 1.3, n: N }, talk: { ratio: 1.3, n: N } }, falls: { standard: { per10min: 3, n: N } } }));
    expect(JSON.stringify(avg)).toBe(before);
  });

  it("is deterministic", () => {
    const c = cal({ pace: { go: { ratio: 1.2, n: N }, boss: { ratio: 1.3, n: N }, defeat: { ratio: 0.9, n: 2 * N } }, bosses: { standard: { wonByAttempt: [0.2, 0.2, 0.2], quit: 0.2, n: N } } });
    expect(applyCalibration(avg, "standard", c)).toEqual(applyCalibration(avg, "standard", c));
  });

  it("go: scales the detour by people's travel time over the profile's, never under the shortest way", () => {
    expect(applyCalibration(avg, "standard", cal({ pace: { go: { ratio: 1.2, n: N } } })).detour).toBeCloseTo(avg.detour * 1.2, 9);
    expect(moved(avg, applyCalibration(avg, "standard", cal({ pace: { go: { ratio: 1.2, n: N } } })))).toEqual(["detour"]);
    expect(applyCalibration(avg, "standard", cal({ pace: { go: { ratio: 0.7, n: N } } })).detour).toBe(1);
  });

  it("talk: people slower over words read slower, and take longer to notice the text", () => {
    const p = applyCalibration(avg, "standard", cal({ pace: { talk: { ratio: 1.25, n: N } } }));
    expect(p.readWordsPerSecond).toBeCloseTo(avg.readWordsPerSecond / 1.25, 9);
    expect(p.readOrient).toBeCloseTo(avg.readOrient * 1.25, 9);
    expect(moved(avg, p)).toEqual(["readOrient", "readWordsPerSecond"]);
    const q = applyCalibration(avg, "standard", cal({ pace: { talk: { ratio: 0.8, n: N } } }));
    expect(q.readWordsPerSecond).toBeGreaterThan(avg.readWordsPerSecond);
  });

  it("boss and defeat: longer fights make presses and reactions slower, modestly (square root)", () => {
    const p = applyCalibration(avg, "standard", cal({ pace: { boss: { ratio: 1.44, n: N } } }));
    expect(p.pressGap).toBeCloseTo(avg.pressGap * 1.2, 9);
    expect(p.reaction).toBeCloseTo(avg.reaction * 1.2, 9);
    expect(moved(avg, p)).toEqual(["pressGap", "reaction"]);
    // Both kinds: geometric mean weighted by samples. 1.44 (n) and 1 (3n): (1.44^(1/4))^(1/2).
    const q = applyCalibration(avg, "standard", cal({ pace: { boss: { ratio: 1.44, n: N }, defeat: { ratio: 1, n: 3 * N } } }));
    expect(q.pressGap).toBeCloseTo(avg.pressGap * Math.pow(1.44, 1 / 8), 9);
    const faster = applyCalibration(avg, "standard", cal({ pace: { defeat: { ratio: 0.81, n: N } } }));
    expect(faster.pressGap).toBeCloseTo(avg.pressGap * 0.9, 9);
  });

  it("use, collect, drive, craft and build move no profile value; paceFactor hands them on, clamped", () => {
    const c = cal({ pace: { use: { ratio: 1.3, n: N }, collect: { ratio: 1.3, n: N }, drive: { ratio: 3, n: N }, craft: { ratio: 0.1, n: N }, build: { ratio: 1.3, n: N - 1 } } });
    expect(applyCalibration(avg, "standard", c)).toBe(avg);
    expect(statsPaceFactor(c, "use")).toBe(1.3);
    expect(statsPaceFactor(c, "drive")).toBe(MAX);
    expect(statsPaceFactor(c, "craft")).toBe(1 / MAX);
    expect(statsPaceFactor(c, "build")).toBe(1);
    expect(statsPaceFactor(undefined, "go")).toBe(1);
    expect(paceFactor(undefined, "go")).toBe(1);
  });

  it("bosses: people who need more tries than the profile is balanced to make it learn slower and notice less at first", () => {
    const [lo, hi] = HUMAN_PASS.standard.tries;
    const mid = (lo + hi) / 2;
    // Everyone wins at attempt 4, against a middle of 2 at standard: sqrt(2).
    const later = applyCalibration(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [0, 0, 0, 1], quit: 0, n: N } } }));
    const s = Math.sqrt(4 / mid);
    expect(later.learnExposures).toBeCloseTo(avg.learnExposures * s, 9);
    expect(later.notice[0]).toBeCloseTo(avg.notice[0] / s, 9);
    expect(later.dodgeSkill[0]).toBeCloseTo(avg.dodgeSkill[0] / s, 9);
    // What is known once learned stays.
    expect(later.notice[1]).toBe(avg.notice[1]);
    expect(later.dodgeSkill[1]).toBe(avg.dodgeSkill[1]);
    expect(moved(avg, later)).toEqual(["dodgeSkill", "learnExposures", "notice"]);
    // Everyone at the first try: the profile gets better, but a first sight never beats knowing it.
    const sooner = applyCalibration(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [1], quit: 0, n: N } } }));
    expect(sooner.learnExposures).toBeLessThan(avg.learnExposures);
    expect(sooner.notice[0]).toBeGreaterThan(avg.notice[0]);
    expect(sooner.notice[0]).toBeLessThanOrEqual(sooner.notice[1]);
    expect(sooner.dodgeSkill[0]).toBeLessThanOrEqual(sooner.dodgeSkill[1]);
    // Only the game's own difficulty counts.
    expect(applyCalibration(avg, "tough", cal({ bosses: { standard: { wonByAttempt: [0, 0, 0, 1], quit: 0, n: N } } }))).toBe(avg);
  });

  it("bosses: abandoned fights count as the profile's patience plus one, and the shares need not add up to one", () => {
    expect(meanTries({ wonByAttempt: [0.5, 0.5], quit: 0 }, 6)).toBeCloseTo(1.5, 9);
    expect(meanTries({ wonByAttempt: [1, 1], quit: 0 }, 6)).toBeCloseTo(1.5, 9);
    expect(meanTries({ wonByAttempt: [0.5], quit: 0.5 }, 6)).toBeCloseTo((1 + 7) / 2, 9);
    expect(meanTries({ wonByAttempt: [], quit: 0 }, 6)).toBeUndefined();
    const quitters = applyCalibration(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [0.3], quit: 0.7, n: N } } }));
    expect(quitters.learnExposures).toBeGreaterThan(avg.learnExposures);
  });

  it("is monotonic in the tries people took", () => {
    const at = (k: number) => applyCalibration(avg, "standard", cal({ bosses: { standard: { wonByAttempt: Array.from({ length: k }, (_, i) => (i === k - 1 ? 1 : 0)), quit: 0, n: N } } }));
    for (let k = 1; k < 6; k++) {
      expect(at(k + 1).learnExposures).toBeGreaterThanOrEqual(at(k).learnExposures);
      expect(at(k + 1).notice[0]).toBeLessThanOrEqual(at(k).notice[0]);
    }
  });

  it("falls: people who fall more than the profile is balanced to make its timing and attention worse", () => {
    const ref = HUMAN_FALLS_PER_10MIN.standard;
    const more = applyCalibration(avg, "standard", cal({ falls: { standard: { per10min: ref * 2.25, n: N } } }));
    // sqrt(2.25) = 1.5, at the clamp.
    expect(more.timingSd).toBeCloseTo(avg.timingSd * 1.5, 9);
    expect(more.lapsePerMinute).toBeCloseTo(avg.lapsePerMinute * 1.5, 9);
    expect(moved(avg, more)).toEqual(["lapsePerMinute", "timingSd"]);
    const none = applyCalibration(avg, "standard", cal({ falls: { standard: { per10min: 0, n: N } } }));
    // No falls at all: as steady as the clamp allows.
    expect(none.timingSd).toBeCloseTo(avg.timingSd / MAX, 9);
  });

  it("never moves a value by more than maxShift from the profile, however extreme the file", () => {
    const wild = cal({
      pace: { go: { ratio: 50, n: N }, talk: { ratio: 50, n: N }, boss: { ratio: 50, n: N }, defeat: { ratio: 50, n: N } },
      bosses: { standard: { wonByAttempt: [], quit: 1, n: N } },
      falls: { standard: { per10min: 500, n: N } },
    });
    const calm = cal({
      pace: { go: { ratio: 0.01, n: N }, talk: { ratio: 0.01, n: N }, boss: { ratio: 0.01, n: N }, defeat: { ratio: 0.01, n: N } },
      bosses: { standard: { wonByAttempt: [1], quit: 0, n: N } },
      falls: { standard: { per10min: 0, n: N } },
    });
    for (const base of Object.values(HUMAN)) {
      for (const c of [wild, calm]) {
        const p = applyCalibration(base, "standard", c);
        for (const k of Object.keys(base) as (keyof HumanProfile)[]) {
          const a = base[k];
          const b = p[k];
          const pairs: [number, number][] = typeof a === "number" ? [[a, b as number]] : Array.isArray(a) ? (a as readonly number[]).map((x, i) => [x, (b as readonly number[])[i]!]) : [];
          for (const [x, y] of pairs) {
            if (x === 0) continue;
            expect(y / x, `${base.id}.${k}`).toBeLessThanOrEqual(MAX + 1e-9);
            expect(y / x, `${base.id}.${k}`).toBeGreaterThanOrEqual(1 / MAX - 1e-9);
          }
        }
      }
    }
  });
});

/* ------------------------------------------------------------ stream H's file */

/** H's file with its simple blocks (typed structurally: this branch's `Calibration` may not have them yet). */
const file = (o: CalibrationBlocks, sessions = 200): Calibration =>
  ({ ...EMPTY_CALIBRATION, generatedAt: "2026-12-14T00:00:00.000Z", sessions, games: 5, ...o }) as Calibration;

describe("fromTelemetry and calibrate on stream H's file", () => {
  it("the empty file (and the committed one) is no data: the very same profile", () => {
    expect(fromTelemetry(EMPTY_CALIBRATION, "standard")).toBeUndefined();
    expect(hasPlayData(EMPTY_CALIBRATION)).toBe(false);
    expect(calibrate(avg, "standard", EMPTY_CALIBRATION)).toBe(avg);
    const raw = JSON.parse(readFileSync(new URL("../../../../../telemetry/calibration.json", import.meta.url), "utf8"));
    for (const c of [raw, parseCalibration(raw)]) {
      expect(hasPlayData(c)).toBe(false);
      expect(calibrate(avg, "standard", c)).toBe(avg);
    }
    expect(calibrate(avg, "standard", undefined)).toBe(avg);
    expect(calibrate(avg, "standard", file({ pace: {}, paceByDifficulty: {}, bossesByDifficulty: {}, fallsByDifficulty: {} }))).toBe(avg);
  });

  it("pace: people over the proving profile, used as it is; the game's difficulty first", () => {
    const p = calibrate(avg, "standard", file({ pace: { go: { ratio: 1.3, n: N }, talk: { ratio: 0.8, n: N }, defeat: { ratio: 1.44, n: N } } }));
    expect(p.detour).toBeCloseTo(avg.detour * 1.3, 9);
    expect(p.readWordsPerSecond).toBeCloseTo(avg.readWordsPerSecond / 0.8, 9);
    expect(p.pressGap).toBeCloseTo(avg.pressGap * 1.2, 9);
    expect(p.reaction).toBeCloseTo(avg.reaction * 1.2, 9);
    // A per-difficulty entry wins over the pooled one; another difficulty's does not count.
    const c = file({ pace: { go: { ratio: 1.3, n: N } }, paceByDifficulty: { standard: { go: { ratio: 1.1, n: N } }, tough: { go: { ratio: 0.7, n: N } } } });
    expect(calibrate(avg, "standard", c).detour).toBeCloseTo(avg.detour * 1.1, 9);
    expect(calibrate(avg, "relaxed", c).detour).toBeCloseTo(avg.detour * 1.3, 9);
    expect(paceFactor(c, "go", "tough")).toBeCloseTo(0.7, 9);
    // A ratio of 1: the profile is right, nothing moves.
    expect(calibrate(avg, "standard", file({ pace: { go: { ratio: 1, n: N } } }))).toBe(avg);
  });

  it("ignores entries with too few samples", () => {
    const thin = file({
      pace: { go: { ratio: 1.4, n: N - 1 } },
      bossesByDifficulty: { standard: { wonByAttempt: [0, 0, 0, 0.5], quit: 0.5, n: N - 1 } },
      fallsByDifficulty: { standard: { per10min: 5, n: 2 } },
    });
    expect(hasPlayData(thin)).toBe(true);
    expect(calibrate(avg, "standard", thin)).toBe(avg);
  });

  it("bosses: wins at each attempt, the game's difficulty only", () => {
    const c = file({ bossesByDifficulty: { standard: { wonByAttempt: [0, 0.1, 0.1, 0.2, 0.2, 0.1, 0.05, 0.05], quit: 0.2, n: 60 } } });
    const late = calibrate(avg, "standard", c);
    expect(late.learnExposures).toBeGreaterThan(avg.learnExposures);
    expect(late.learnExposures).toBeLessThanOrEqual(avg.learnExposures * HUMAN_CALIBRATION.maxShift + 1e-9);
    expect(late.notice[0]).toBeLessThan(avg.notice[0]);
    expect(calibrate(avg, "relaxed", c)).toBe(avg);
    const early = calibrate(avg, "standard", file({ bossesByDifficulty: { standard: { wonByAttempt: [0.9, 0.1, 0, 0, 0, 0, 0, 0], quit: 0, n: 60 } } }));
    expect(early.learnExposures).toBeLessThan(avg.learnExposures);
  });

  it("falls: per ten minutes against the difficulty's yardstick", () => {
    const ref = HUMAN_FALLS_PER_10MIN.standard;
    const p = calibrate(avg, "standard", file({ fallsByDifficulty: { standard: { per10min: ref * 1.21, n: 40 } } }));
    expect(p.timingSd).toBeCloseTo(avg.timingSd * 1.1, 9);
    expect(p.lapsePerMinute).toBeCloseTo(avg.lapsePerMinute * 1.1, 9);
    const q = calibrate(avg, "standard", file({ fallsByDifficulty: { standard: { per10min: ref * 0.81, n: 40 } } }));
    expect(q.timingSd).toBeCloseTo(avg.timingSd * 0.9, 9);
  });

  it("never throws on malformed input; malformed entries are dropped one by one", () => {
    const bad: unknown[] = [
      undefined, null, 3, "x", [], {}, { v: 2 }, { pace: "fast" }, { pace: { go: { ratio: "fast", n: 99 } }, bossesByDifficulty: { standard: 5 }, fallsByDifficulty: [] },
      { pace: { swim: { ratio: 2, n: 99 }, go: { ratio: -1, n: 99 }, talk: { ratio: 2 } }, bossesByDifficulty: { standard: { wonByAttempt: [0.5, "x"], quit: 0, n: 99 }, hard: { wonByAttempt: [1], quit: 0, n: 99 } } },
      { fallsByDifficulty: { standard: { per10min: Number.NaN, n: 99 } }, paceByDifficulty: { standard: [1, 2] } },
    ];
    for (const b of bad) {
      expect(() => fromTelemetry(b, "standard")).not.toThrow();
      expect(fromTelemetry(b, "standard")).toBeUndefined();
      expect(calibrate(avg, "standard", b as Calibration)).toBe(avg);
      // Through H's parser first, as the pipeline does.
      expect(calibrate(avg, "standard", parseCalibration(b))).toBe(avg);
    }
    const mixed = fromTelemetry({ pace: { go: { ratio: 1.2, n: 50 }, swim: { ratio: 2, n: 99 } }, bossesByDifficulty: { tough: { wonByAttempt: [1, "x"], quit: 0, n: 40 } } }, "standard")!;
    expect(mixed.pace).toEqual({ go: { ratio: 1.2, n: 50 } });
    expect(mixed.bosses).toEqual({});
  });

  it("an extreme file moves nothing further than maxShift", () => {
    const wild = file({
      pace: { go: { ratio: 50, n: 400 }, talk: { ratio: 50, n: 400 }, boss: { ratio: 50, n: 400 } },
      bossesByDifficulty: { standard: { wonByAttempt: [], quit: 1, n: 400 } },
      fallsByDifficulty: { standard: { per10min: 500, n: 400 } },
    });
    const p = calibrate(avg, "standard", wild);
    expect(Object.keys(calibrationShift(avg, p)).length).toBeGreaterThan(5);
    for (const [k, f] of Object.entries(calibrationShift(avg, p))) {
      expect(f, k).toBeLessThanOrEqual(HUMAN_CALIBRATION.maxShift + 1e-9);
      expect(f, k).toBeGreaterThanOrEqual(1 / HUMAN_CALIBRATION.maxShift - 1e-9);
    }
  });
});

describe("calibrationShift and calibrationNote", () => {
  it("say which parameters moved and by what factor, and nothing when nothing moved", () => {
    expect(calibrationShift(avg, avg)).toEqual({});
    expect(calibrationNote(avg, avg)).toBeUndefined();
    const c = file({ pace: { go: { ratio: 1.2, n: N } }, bossesByDifficulty: { standard: { wonByAttempt: [0, 0, 0, 0.5, 0.5], quit: 0, n: 60 } } });
    const p = calibrate(avg, "standard", c);
    const s = calibrationShift(avg, p);
    expect(s.detour).toBeCloseTo(1.2, 9);
    expect(Object.keys(s).sort()).toEqual(["detour", "dodgeSkill[0]", "learnExposures", "notice[0]"]);
    expect(calibrationNote(avg, p, c)).toMatch(/^The average profile was adjusted to how people really play \(200 play sessions\): .*detour x1\.2/);
  });
});
