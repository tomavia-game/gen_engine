/**
 * Open-world acceptance (docs/OPENWORLD.md, V2): on generated worlds for seeds 1 to 5
 * the bot passes every story mission of both reference games (chained, each from the
 * end of the one before) and climbs the survival ladder from the first mission to the
 * iron pick within its cap, within a CPU budget. Runs in plain Node child processes
 * (scripts/open-acceptance.ts) and only with GEN_OPEN_ACCEPTANCE=1: about two
 * and a half minutes of CPU (under a minute of wall time), outside the request path and the default suite.
 *
 * Every story mission and the finale must pass (finales after open-world auto-balance), also when each
 * stage that can fail is failed once on purpose and retried (the drill pass).
 * As of openworld-g2 (G5) both reference games pass on seeds 1 to 5 (docs/OPENWORLD.md, Status). Five seeds,
 * not three, so that a small change to the world generator does not slip through on lucky layouts.
 */
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const run = promisify(execFile);
const script = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "scripts", "open-acceptance.ts");

interface Row {
  fixture: string;
  seed: number;
  cpuMs: number;
  runs: { quest: string; kind: string; outcome: string; seconds: number; drills: number; unplayed?: number[]; note: string }[];
  ladder: { outcome: string; at: Record<string, number> } | null;
  escapes: { stars: number; outcome: string; note: string }[];
  traffic: { cars: number; moving: number; share: number };
}

async function accept(fixture: string, seeds: number[], drill = false): Promise<Row[]> {
  const { stdout } = await run(process.execPath, ["--import", "tsx", script, fixture, seeds.join(","), ...(drill ? ["drill"] : [])], { cwd: dirname(script), maxBuffer: 1 << 24 });
  return stdout.trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Row);
}

describe.runIf(process.env.GEN_OPEN_ACCEPTANCE === "1")("open-world acceptance", () => {
  it("passes every story mission and the finale of both fixtures and the survival ladder on seeds 1 to 5", async () => {
    const [city, vale] = await Promise.all([accept("open_saltmarrow", [1, 2, 3, 4, 5]), accept("open_sundered_vale", [1, 2, 3, 4, 5])]);
    for (const r of [...city!, ...vale!]) {
      for (const m of r.runs) {
        if (m.kind !== "story" && m.kind !== "finale") continue;
        expect(m.outcome, `${r.fixture} seed ${r.seed} ${m.quest}: ${m.note}`).toBe("done");
        // Every stage was played: none began and passed in one step (playtest.open_stage_unplayed).
        expect(m.unplayed ?? [], `${r.fixture} seed ${r.seed} ${m.quest}: stages that passed as they began`).toEqual([]);
      }
      // Each fixture and seed within the CPU the design allots to all of a game's open playtests.
      expect(r.cpuMs, `${r.fixture} seed ${r.seed}`).toBeLessThan(70_000);
    }
    // Issue #14: the bot loses three and five stars from the first story mission's start on every seed.
    // Issue #31: the city's traffic keeps moving around the bot through all its missions.
    for (const r of city!) expect(r.traffic.share, `seed ${r.seed} ${JSON.stringify(r.traffic)}`).toBeGreaterThanOrEqual(0.5);
    for (const r of city!) expect(r.escapes.map((e) => `${e.stars} ${e.outcome} ${e.note}`.trim()), `seed ${r.seed}`).toEqual(["3 done", "5 done"]);
    for (const r of vale!) {
      expect(r.ladder?.outcome, `seed ${r.seed}`).toBe("done");
      expect(Math.max(...Object.values(r.ladder!.at))).toBeLessThan(1800);
    }
  }, 1_500_000);

  // Issue #1: a stage a person can fail (a clock, a fail condition, an escort) must be finishable after Retry,
  // wherever the failure happened (in the street, inside a building, at the wheel). Every such stage of every
  // story mission is failed once on purpose and retried; the mission must still pass.
  it("finishes every story mission after a forced fail and Retry of each failable stage, both fixtures, seeds 1 to 5", async () => {
    const [city, vale] = await Promise.all([accept("open_saltmarrow", [1, 2, 3, 4, 5], true), accept("open_sundered_vale", [1, 2, 3, 4, 5], true)]);
    let drills = 0;
    for (const r of [...city!, ...vale!]) {
      for (const m of r.runs) {
        if (m.kind !== "story" && m.kind !== "finale") continue;
        drills += m.drills;
        expect(m.outcome, `${r.fixture} seed ${r.seed} ${m.quest} (drilled ${m.drills}): ${m.note}`).toBe("done");
      }
    }
    // The city's timed, chase, escort and wreck stages were all drilled (the vale's story has none that can fail).
    expect(drills).toBeGreaterThanOrEqual(5 * 4);
  }, 1_500_000);
});
