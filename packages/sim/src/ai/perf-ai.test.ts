import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("archetype performance", () => {
  // Measured in plain Node (see perf-ai.bench.ts): vitest's transform would distort timings.
  it("fifty enemies of mixed archetypes cost well under a millisecond per tick", () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const out = execFileSync(process.execPath, ["--import", "tsx", join(here, "perf-ai.bench.ts")], { cwd: here, encoding: "utf8" });
    const { msPerTick, active } = JSON.parse(out.trim().split("\n")[0]!) as { msPerTick: number; active: number };
    expect(active).toBeGreaterThanOrEqual(35);
    expect(msPerTick).toBeLessThan(1);
  }, 60_000);
});
