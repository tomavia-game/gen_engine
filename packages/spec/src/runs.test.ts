import { describe, expect, it } from "vitest";
import { GameSpec, RUNS_MAX, runCount, runSeed, runWorldSeed } from "./index";
import { FIXTURES } from "./fixtures";

describe("run worlds (#220)", () => {
  it("run 0 is the play seed itself", () => {
    for (const s of [0, 1, 1234, 1392889390, 2147483646]) expect(runSeed(s, 0)).toBe(s);
  });

  it("the other runs get other seeds, stable across versions and engines (recorded values)", () => {
    expect([1, 2, 3].map((r) => runSeed(1392889390, r))).toEqual([2129924553, 1403442304, 977149100]);
    expect([1, 2].map((r) => runSeed(1234, r))).toEqual([1494424294, 870608618]);
    for (const s of [0, 7, 1234, 1392889390]) {
      const seeds = [0, 1, 2, 3].map((r) => runSeed(s, r));
      expect(new Set(seeds).size).toBe(4);
      for (const x of seeds) expect(Number.isInteger(x) && x >= 0 && x < 2147483647).toBe(true);
    }
  });

  it("a game without meta.runs has one world; with it, run r plays world r mod runs", () => {
    const one = GameSpec.parse(FIXTURES.top_lanternfox);
    expect(runCount(one)).toBe(1);
    expect(runWorldSeed(one, 5)).toBe(one.meta.seed);
    const three = GameSpec.parse({ ...FIXTURES.top_lanternfox, meta: { ...FIXTURES.top_lanternfox!.meta, runs: 3 } });
    expect(runCount(three)).toBe(3);
    expect(runWorldSeed(three, 0)).toBe(three.meta.seed);
    expect(runWorldSeed(three, 4)).toBe(runSeed(three.meta.seed, 1));
    expect(runWorldSeed(three, 3)).toBe(three.meta.seed);
  });

  it("meta.runs is optional and bounded", () => {
    const meta = FIXTURES.top_lanternfox!.meta;
    expect(GameSpec.safeParse({ ...FIXTURES.top_lanternfox, meta: { ...meta, runs: 1 } }).success).toBe(false);
    expect(GameSpec.safeParse({ ...FIXTURES.top_lanternfox, meta: { ...meta, runs: RUNS_MAX + 1 } }).success).toBe(false);
    expect(GameSpec.parse(FIXTURES.top_lanternfox).meta.runs).toBeUndefined();
  });
});
