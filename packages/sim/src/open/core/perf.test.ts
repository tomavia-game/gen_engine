import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OPEN } from "@gen/spec";

interface Result {
  id: string;
  stand: { msPerTick: number; live: number };
  crowd: { msPerTick: number; live: number };
  drive: { msPerTick: number; live: { min: number; max: number } };
}

describe("open-world performance", () => {
  // Measured in plain Node (perf-open.ts), as the core perf test does: vitest's transform
  // slows cross-module calls several fold. On an idle machine every case runs in 0.05 to
  // 0.15 ms per tick (the budget is 0.3 ms). The floor here is far looser so a busy machine
  // does not fail the suite; run the script for the real numbers.
  const FLOOR_MS = 1.5;

  it("ticks stay cheap with a full world and streaming keeps live entities under the cap", () => {
    const script = join(dirname(fileURLToPath(import.meta.url)), "perf-open.ts");
    let best: Result[] = [];
    let worst = Infinity;
    for (let i = 0; i < 3 && worst > FLOOR_MS; i++) {
      const out = execFileSync(process.execPath, ["--import", "tsx", script], { cwd: dirname(script), encoding: "utf8" });
      const rs = out.trim().split("\n").map((l) => JSON.parse(l) as Result);
      const w = Math.max(...rs.flatMap((r) => [r.stand.msPerTick, r.crowd.msPerTick, r.drive.msPerTick]));
      if (w < worst) {
        worst = w;
        best = rs;
      }
    }
    expect(best.length).toBe(2);
    for (const r of best) {
      expect(r.crowd.live, r.id).toBeGreaterThanOrEqual(OPEN.maxEntities);
      expect(r.drive.live.max, r.id).toBeLessThanOrEqual(OPEN.maxEntities);
      expect(r.stand.live, r.id).toBeGreaterThan(150);
    }
    expect(worst).toBeLessThan(FLOOR_MS);
  }, 120_000);
});
