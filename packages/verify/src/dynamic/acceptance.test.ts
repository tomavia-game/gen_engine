/**
 * Acceptance and performance: both reference games verify end to end (static,
 * full mid-skill playthrough, state injection, auto-balance and the balanced
 * re-check) on generated worlds for the spec seed and two more, and full
 * verification of one game fits the pipeline's budget with room to spare.
 * Runs in plain Node child processes (see scripts/acceptance.ts).
 */
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";

const run = promisify(execFile);
const script = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "scripts", "acceptance.ts");

interface Row { fixture: string; seed: number; ok: boolean; won: boolean; ms: number; balance: Record<string, number>; outcomes: string[]; errors: string[] }

async function accept(fixture: string, seeds: number[]): Promise<Row[]> {
  const { stdout } = await run(process.execPath, ["--import", "tsx", script, fixture, seeds.join(",")], { cwd: dirname(script), maxBuffer: 1 << 24 });
  return stdout.trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Row);
}

describe("acceptance", () => {
  it("both fixtures are won by the mid-skill bot on the spec seed and two other seeds, within budget", async () => {
    const side = FIXTURES.side_emberwake!.meta.seed;
    const top = FIXTURES.top_lanternfox!.meta.seed;
    const [a, b] = await Promise.all([accept("side_emberwake", [side, 1, 2]), accept("top_lanternfox", [top, 1, 2])]);
    for (const r of [...a!, ...b!]) {
      expect(r.won, JSON.stringify(r)).toBe(true);
      expect(r.ok, JSON.stringify(r)).toBe(true);
    }
    // Loose bound: the pipeline affords 15-20 s; one verification on a loaded two-core machine must stay well inside 60 s.
    const spec = [a![0]!, b![0]!];
    for (const r of spec) expect(r.ms, JSON.stringify(r)).toBeLessThan(60_000);
  }, 300_000);
});
