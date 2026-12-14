import { describe, expect, it } from "vitest";
import { HUMAN, HUMAN_CALIBRATION, HUMAN_FALLS_PER_10MIN, HUMAN_PASS, type HumanProfile, type PlayCalibration } from "@gen/spec";
import { calibrate, loadCalibration, meanTries, paceFactor } from "./calibrate";

const N = HUMAN_CALIBRATION.minSamples;
const MAX = HUMAN_CALIBRATION.maxShift;
const cal = (o: Partial<PlayCalibration> = {}): PlayCalibration => ({ version: 1, sessions: 100, pace: {}, bosses: {}, falls: {}, ...o });
const avg = HUMAN.average;
/** Keys whose values differ between two profiles. */
const moved = (a: HumanProfile, b: HumanProfile) => (Object.keys(a) as (keyof HumanProfile)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();

describe("calibrate", () => {
  it("returns the very same profile with no calibration, an empty one, or only thin entries", () => {
    expect(calibrate(avg, "standard")).toBe(avg);
    expect(calibrate(avg, "standard", cal())).toBe(avg);
    const thin = cal({ pace: { go: { ratio: 1.4, n: N - 1 } }, bosses: { standard: { wonByAttempt: [0.1], quit: 0.5, n: N - 1 } }, falls: { standard: { per10min: 5, n: 2 } } });
    expect(calibrate(avg, "standard", thin)).toBe(avg);
    // Neutral entries (people exactly as the profile) change nothing either.
    expect(calibrate(avg, "standard", cal({ pace: { go: { ratio: 1, n: N } } }))).toBe(avg);
  });

  it("never changes the profile it was given", () => {
    const before = JSON.stringify(avg);
    calibrate(avg, "standard", cal({ pace: { go: { ratio: 1.3, n: N }, talk: { ratio: 1.3, n: N } }, falls: { standard: { per10min: 3, n: N } } }));
    expect(JSON.stringify(avg)).toBe(before);
  });

  it("is deterministic", () => {
    const c = cal({ pace: { go: { ratio: 1.2, n: N }, boss: { ratio: 1.3, n: N }, defeat: { ratio: 0.9, n: 2 * N } }, bosses: { standard: { wonByAttempt: [0.2, 0.2, 0.2], quit: 0.2, n: N } } });
    expect(calibrate(avg, "standard", c)).toEqual(calibrate(avg, "standard", c));
  });

  it("go: scales the detour by people's travel time over the profile's, never under the shortest way", () => {
    expect(calibrate(avg, "standard", cal({ pace: { go: { ratio: 1.2, n: N } } })).detour).toBeCloseTo(avg.detour * 1.2, 9);
    expect(moved(avg, calibrate(avg, "standard", cal({ pace: { go: { ratio: 1.2, n: N } } })))).toEqual(["detour"]);
    expect(calibrate(avg, "standard", cal({ pace: { go: { ratio: 0.7, n: N } } })).detour).toBe(1);
  });

  it("talk: people slower over words read slower, and take longer to notice the text", () => {
    const p = calibrate(avg, "standard", cal({ pace: { talk: { ratio: 1.25, n: N } } }));
    expect(p.readWordsPerSecond).toBeCloseTo(avg.readWordsPerSecond / 1.25, 9);
    expect(p.readOrient).toBeCloseTo(avg.readOrient * 1.25, 9);
    expect(moved(avg, p)).toEqual(["readOrient", "readWordsPerSecond"]);
    const q = calibrate(avg, "standard", cal({ pace: { talk: { ratio: 0.8, n: N } } }));
    expect(q.readWordsPerSecond).toBeGreaterThan(avg.readWordsPerSecond);
  });

  it("boss and defeat: longer fights make presses and reactions slower, modestly (square root)", () => {
    const p = calibrate(avg, "standard", cal({ pace: { boss: { ratio: 1.44, n: N } } }));
    expect(p.pressGap).toBeCloseTo(avg.pressGap * 1.2, 9);
    expect(p.reaction).toBeCloseTo(avg.reaction * 1.2, 9);
    expect(moved(avg, p)).toEqual(["pressGap", "reaction"]);
    // Both kinds: geometric mean weighted by samples. 1.44 (n) and 1 (3n): (1.44^(1/4))^(1/2).
    const q = calibrate(avg, "standard", cal({ pace: { boss: { ratio: 1.44, n: N }, defeat: { ratio: 1, n: 3 * N } } }));
    expect(q.pressGap).toBeCloseTo(avg.pressGap * Math.pow(1.44, 1 / 8), 9);
    const faster = calibrate(avg, "standard", cal({ pace: { defeat: { ratio: 0.81, n: N } } }));
    expect(faster.pressGap).toBeCloseTo(avg.pressGap * 0.9, 9);
  });

  it("use, collect, drive, craft and build move no profile value; paceFactor hands them on, clamped", () => {
    const c = cal({ pace: { use: { ratio: 1.3, n: N }, collect: { ratio: 1.3, n: N }, drive: { ratio: 3, n: N }, craft: { ratio: 0.1, n: N }, build: { ratio: 1.3, n: N - 1 } } });
    expect(calibrate(avg, "standard", c)).toBe(avg);
    expect(paceFactor(c, "use")).toBe(1.3);
    expect(paceFactor(c, "drive")).toBe(MAX);
    expect(paceFactor(c, "craft")).toBe(1 / MAX);
    expect(paceFactor(c, "build")).toBe(1);
    expect(paceFactor(undefined, "go")).toBe(1);
  });

  it("bosses: people who need more tries than the profile is balanced to make it learn slower and notice less at first", () => {
    const [lo, hi] = HUMAN_PASS.standard.tries;
    const mid = (lo + hi) / 2;
    // Everyone wins at attempt 4, against a middle of 2 at standard: sqrt(2).
    const later = calibrate(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [0, 0, 0, 1], quit: 0, n: N } } }));
    const s = Math.sqrt(4 / mid);
    expect(later.learnExposures).toBeCloseTo(avg.learnExposures * s, 9);
    expect(later.notice[0]).toBeCloseTo(avg.notice[0] / s, 9);
    expect(later.dodgeSkill[0]).toBeCloseTo(avg.dodgeSkill[0] / s, 9);
    // What is known once learned stays.
    expect(later.notice[1]).toBe(avg.notice[1]);
    expect(later.dodgeSkill[1]).toBe(avg.dodgeSkill[1]);
    expect(moved(avg, later)).toEqual(["dodgeSkill", "learnExposures", "notice"]);
    // Everyone at the first try: the profile gets better, but a first sight never beats knowing it.
    const sooner = calibrate(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [1], quit: 0, n: N } } }));
    expect(sooner.learnExposures).toBeLessThan(avg.learnExposures);
    expect(sooner.notice[0]).toBeGreaterThan(avg.notice[0]);
    expect(sooner.notice[0]).toBeLessThanOrEqual(sooner.notice[1]);
    expect(sooner.dodgeSkill[0]).toBeLessThanOrEqual(sooner.dodgeSkill[1]);
    // Only the game's own difficulty counts.
    expect(calibrate(avg, "tough", cal({ bosses: { standard: { wonByAttempt: [0, 0, 0, 1], quit: 0, n: N } } }))).toBe(avg);
  });

  it("bosses: abandoned fights count as the profile's patience plus one, and the shares need not add up to one", () => {
    expect(meanTries({ wonByAttempt: [0.5, 0.5], quit: 0 }, 6)).toBeCloseTo(1.5, 9);
    expect(meanTries({ wonByAttempt: [1, 1], quit: 0 }, 6)).toBeCloseTo(1.5, 9);
    expect(meanTries({ wonByAttempt: [0.5], quit: 0.5 }, 6)).toBeCloseTo((1 + 7) / 2, 9);
    expect(meanTries({ wonByAttempt: [], quit: 0 }, 6)).toBeUndefined();
    const quitters = calibrate(avg, "standard", cal({ bosses: { standard: { wonByAttempt: [0.3], quit: 0.7, n: N } } }));
    expect(quitters.learnExposures).toBeGreaterThan(avg.learnExposures);
  });

  it("is monotonic in the tries people took", () => {
    const at = (k: number) => calibrate(avg, "standard", cal({ bosses: { standard: { wonByAttempt: Array.from({ length: k }, (_, i) => (i === k - 1 ? 1 : 0)), quit: 0, n: N } } }));
    for (let k = 1; k < 6; k++) {
      expect(at(k + 1).learnExposures).toBeGreaterThanOrEqual(at(k).learnExposures);
      expect(at(k + 1).notice[0]).toBeLessThanOrEqual(at(k).notice[0]);
    }
  });

  it("falls: people who fall more than the profile is balanced to make its timing and attention worse", () => {
    const ref = HUMAN_FALLS_PER_10MIN.standard;
    const more = calibrate(avg, "standard", cal({ falls: { standard: { per10min: ref * 2.25, n: N } } }));
    // sqrt(2.25) = 1.5, at the clamp.
    expect(more.timingSd).toBeCloseTo(avg.timingSd * 1.5, 9);
    expect(more.lapsePerMinute).toBeCloseTo(avg.lapsePerMinute * 1.5, 9);
    expect(moved(avg, more)).toEqual(["lapsePerMinute", "timingSd"]);
    const none = calibrate(avg, "standard", cal({ falls: { standard: { per10min: 0, n: N } } }));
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
        const p = calibrate(base, "standard", c);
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

describe("loadCalibration", () => {
  const good = {
    version: 1,
    sessions: 412,
    pace: { go: { ratio: 1.2, n: 80 }, talk: { ratio: 0.9, n: 40 } },
    bosses: { standard: { wonByAttempt: [0.3, 0.3, 0.2], quit: 0.2, n: 55 } },
    falls: { relaxed: { per10min: 0.7, n: 33 } },
  };

  it("reads a well-formed file as it is", () => {
    expect(loadCalibration(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  it("gives undefined, never a throw, for anything that is not a version 1 calibration", () => {
    for (const bad of [undefined, null, 3, "x", [], {}, { version: 2, sessions: 1 }, { version: 1 }, { version: 1, sessions: -1 }, { version: 1, sessions: "many" }, { ...good, pace: [] }, { ...good, bosses: 5 }, { ...good, falls: "none" }]) {
      expect(() => loadCalibration(bad)).not.toThrow();
      expect(loadCalibration(bad)).toBeUndefined();
    }
  });

  it("treats missing sections as empty", () => {
    expect(loadCalibration({ version: 1, sessions: 0 })).toEqual({ version: 1, sessions: 0, pace: {}, bosses: {}, falls: {} });
  });

  it("drops malformed entries and unknown keys and keeps the rest", () => {
    const c = loadCalibration({
      ...good,
      pace: { ...good.pace, swim: { ratio: 1, n: 99 }, use: { ratio: -1, n: 99 }, build: { ratio: 1.1 }, craft: "fast" },
      bosses: { ...good.bosses, tough: { wonByAttempt: [0.5, "x"], quit: 0, n: 99 }, hard: { wonByAttempt: [1], quit: 0, n: 99 } },
      falls: { ...good.falls, standard: { per10min: Number.NaN, n: 99 } },
      extra: true,
    });
    expect(c).toEqual(good);
  });

  it("feeds calibrate: the parsed file moves the profile the same way as the object", () => {
    const c = loadCalibration(JSON.parse(JSON.stringify(good)))!;
    expect(calibrate(avg, "standard", c)).toEqual(calibrate(avg, "standard", good as PlayCalibration));
    expect(calibrate(avg, "standard", c)).not.toBe(avg);
  });
});
