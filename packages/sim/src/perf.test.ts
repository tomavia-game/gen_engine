import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("performance", () => {
  // Measured in plain Node (scripts/perf.ts): vitest's module transform slows
  // cross-module calls several fold, so an in-process timing would mislead.
  it("runs at least 3000 ticks per second with 200 active entities", () => {
    const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "perf.ts");
    const out = execFileSync(process.execPath, ["--import", "tsx", script], { cwd: dirname(script), encoding: "utf8" });
    const { tps, active } = JSON.parse(out.trim().split("\n").pop()!) as { tps: number; active: number };
    expect(active).toBeGreaterThanOrEqual(200);
    expect(tps).toBeGreaterThan(3000);
  });
});
