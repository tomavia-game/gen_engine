import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("performance", () => {
  // Measured in plain Node (scripts/perf.ts): vitest's module transform slows
  // cross-module calls several fold, so an in-process timing would mislead.
  // Best of up to three runs, since other test files compete for the CPU.
  // About 5,600 ticks per second on an idle machine (the target is 3,000). The floor here is far
  // lower so a busy CI runner or a loaded developer machine does not fail the suite; run
  // `pnpm --filter @gen/sim perf` for the real number.
  const FLOOR = 600;

  it("stays fast with 200 active entities", () => {
    const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "perf.ts");
    let best = { tps: 0, active: 0 };
    for (let i = 0; i < 3 && best.tps <= FLOOR; i++) {
      const out = execFileSync(process.execPath, ["--import", "tsx", script], { cwd: dirname(script), encoding: "utf8" });
      const r = JSON.parse(out.trim().split("\n").pop()!) as { tps: number; active: number };
      if (r.tps > best.tps) best = r;
    }
    expect(best.active).toBeGreaterThanOrEqual(200);
    expect(best.tps).toBeGreaterThan(FLOOR);
  }, 60_000);
});
