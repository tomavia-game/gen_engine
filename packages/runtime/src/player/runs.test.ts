import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, runSeed } from "@gen/spec";
import { runAfterRestart, seedOfRun } from "./runs";

describe("which world a restart plays (#220)", () => {
  const plain = parseSpec(FIXTURES.top_lanternfox!);
  const runs = parseSpec({ ...FIXTURES.top_lanternfox!, meta: { ...FIXTURES.top_lanternfox!.meta, runs: 3 }, lose: { ...FIXTURES.top_lanternfox!.lose, death: "permadeath" } });

  it("Play again after a fall starts the next run world, and the worlds come round again", () => {
    let run = 0;
    const seeds = [seedOfRun(runs, run, runs.meta.seed)];
    for (let k = 0; k < 3; k++) {
      run = runAfterRestart(runs, run, "lost");
      seeds.push(seedOfRun(runs, run, runs.meta.seed));
    }
    expect(seeds).toEqual([runs.meta.seed, runSeed(runs.meta.seed, 1), runSeed(runs.meta.seed, 2), runs.meta.seed]);
  });

  it("a restart without a fall plays the same world again", () => {
    expect(runAfterRestart(runs, 1, "playing")).toBe(1);
    expect(runAfterRestart(runs, 1, "won")).toBe(1);
  });

  it("a game without run worlds always plays its one world", () => {
    expect(runAfterRestart(plain, 0, "lost")).toBe(0);
    expect(seedOfRun(plain, 0, plain.meta.seed)).toBe(plain.meta.seed);
  });
});
