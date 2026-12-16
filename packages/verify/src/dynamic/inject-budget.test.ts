/**
 * The injection checks run on a wall-clock budget; what the budget skips is said, never silently dropped and never
 * a verdict: one info issue inject.budget and the same words in the checklist note.
 */
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { checkBossPhases, checkGates, checkStages, INJECT_LIMITS, injectReport } from "./inject";

const spec = parseSpec(FIXTURES.side_emberwake!);
const world = buildWorld(spec, spec.meta.seed);
const hints = { flags: new Set<string>(), steps: [] } as never;
// The opening of each main stage, as the playthrough would hand them over: the start area, so the checks exist.
const stages = spec.quests.filter((q) => q.main).flatMap((q) => q.stages.map((_, stage) => ({ quest: q.id, stage, at: { area: Object.keys(world.areas)[0]! }, seconds: 0 })));
const parts = (end: number) => [
  checkBossPhases(spec, world, spec.meta.seed, hints, [], INJECT_LIMITS, end),
  checkGates(spec, world, spec.meta.seed, hints, INJECT_LIMITS, end),
  checkStages(spec, world, spec.meta.seed, hints, stages, INJECT_LIMITS, end),
];

describe("injection checks the budget skips", () => {
  it("with no time at all, every check is counted as not run, as one info issue that blocks nothing", () => {
    const r = injectReport(parts(-Infinity));
    const n = spec.bosses.reduce((s, b) => s + b.phases.length, 0);
    const b = r.issues.find((i) => i.code === "inject.budget")!;
    expect(b).toBeDefined();
    expect(b.severity).toBe("info");
    const m = /^(\d+) of (\d+) injection checks were not run for lack of time \(kinds: (.+)\)\.$/.exec(b.message)!;
    expect(m).not.toBeNull();
    expect(m[1]).toBe(m[2]);
    expect(Number(m[1])).toBeGreaterThanOrEqual(n + 1);
    expect(m[3]).toMatch(/boss phase \d+/);
    expect(m[3]).toMatch(/gated door \d+/);
    expect(m[3]).toMatch(/quest stage \d+/);
    expect(r.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(r.checklist.pass).toBe(true);
    expect(r.checklist.note).toBe(`0/0 injection checks passed; ${b.message.slice(0, -1)}`);
  });
  it("with time to spare (the gates and boss phases of a small fixture), there is no such issue", () => {
    const p = parts(Infinity);
    p[2] = { issues: [], checks: [], skipped: [] };
    const r = injectReport(p);
    expect(r.issues.some((i) => i.code === "inject.budget")).toBe(false);
    expect(r.checklist.note).toMatch(/^\d+\/\d+ injection checks passed$/);
  });
});
