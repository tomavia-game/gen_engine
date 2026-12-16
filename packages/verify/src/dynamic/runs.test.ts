/**
 * #220: verification plays every run world of a run-based game (Fox Fold, round C), and says which one
 * failed; a game without meta.runs is verified as before.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, runSeed, type PlaytestResult, type VerifyReport } from "@gen/spec";
import { verify } from "../pipeline";
import { runsStage } from "./runs";

const stored = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-16/data/paper-fox/bundle.json", import.meta.url), "utf8")).spec);
const whole = (r: VerifyReport) => r.playtests.filter((p) => !p.from && !p.profile);

describe("run worlds in verification (#220)", () => {
  it("with meta.runs = 3 each other run world is played whole, and a failing one is named", async () => {
    const spec = parseSpec({ ...stored, meta: { ...stored.meta, runs: 3 } });
    const { report } = await verify(spec, { human: { off: true } });
    const main = whole(report).find((p) => p.run === undefined)!;
    expect(main.seed).toBe(spec.meta.seed);
    // The stored game's own world is won (it shipped), so the other two are played.
    expect(main.outcome).toBe("won");
    const others = report.playtests.filter((p): p is PlaytestResult & { run: number } => p.run !== undefined);
    expect(others.map((p) => [p.run, p.seed])).toEqual([[1, runSeed(spec.meta.seed, 1)], [2, runSeed(spec.meta.seed, 2)]]);
    for (const p of others) {
      if (p.outcome === "won") continue;
      expect(report.issues.some((i) => i.severity === "error" && i.message.includes(`run world ${p.run + 1} of 3 (seed ${p.seed})`))).toBe(true);
    }
  }, 300_000);

  it("the stored game (no meta.runs) has no run worlds to play", () => {
    expect(stored.meta.runs).toBeUndefined();
    expect(runsStage.skip?.({ spec: stored } as never)).toBe(true);
  });
});
