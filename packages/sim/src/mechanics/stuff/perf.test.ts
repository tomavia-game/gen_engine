import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("adds well under 0.3 ms a tick on a full area with a thousand cells alight", () => {
  const script = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "scripts", "perf-stuff.ts");
  let best = { added: Infinity, lit: 0, smoky: 0 };
  for (let i = 0; i < 3 && best.added > 0.15; i++) {
    const out = execFileSync(process.execPath, ["--import", "tsx", script], { cwd: dirname(script), encoding: "utf8" });
    const r = JSON.parse(out.trim().split("\n").pop()!) as typeof best;
    if (r.added < best.added) best = r;
  }
  expect(best.lit).toBeGreaterThan(500);
  expect(best.smoky).toBeGreaterThan(500);
  expect(best.added).toBeLessThan(0.3);
}, 60_000);
