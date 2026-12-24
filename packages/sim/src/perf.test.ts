import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("performance", () => {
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
