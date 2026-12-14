import { describe, expect, it } from "vitest";
import { Ducker, dbToGain, type DuckParam } from "./duck";

function recorder() {
  const log: [string, number, number][] = [];
  const p: DuckParam = {
    cancelScheduledValues: (t) => log.push(["cancel", 0, t]),
    setTargetAtTime: (v, t) => log.push(["set", v, t]),
  };
  return { p, log };
}

describe("ducking under the vehicle blast", () => {
  it("dips by the asked dB and comes back after the hold", () => {
    const { p, log } = recorder();
    new Ducker(p).duck(2, -6, 0.4);
    expect(log[0]).toEqual(["cancel", 0, 2]);
    expect(log[1]![1]).toBeCloseTo(dbToGain(-6), 5);
    expect(log[1]![1]).toBeCloseTo(0.501, 2);
    expect(log[2]).toEqual(["set", 1, 2.4]);
  });

  it("extends an overlapping duck and keeps the deeper level", () => {
    const { p, log } = recorder();
    const d = new Ducker(p);
    d.duck(1, -9, 0.4);
    d.duck(1.2, -3, 0.4);
    expect(log[4]![1]).toBeCloseTo(dbToGain(-9), 5);
    expect(log[5]).toEqual(["set", 1, 1.6]);
    // A later, separate duck starts fresh.
    d.duck(5, -3, 0.4);
    expect(log[7]![1]).toBeCloseTo(dbToGain(-3), 5);
  });
});
