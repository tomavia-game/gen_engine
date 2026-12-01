import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { runStatic, staticCheck } from "./static";
import { buildModel } from "./solver/model";
import { search, trace } from "./solver/search";
import { describeIssues, errors, fixture } from "./testkit";

/**
 * Warnings the reference fixtures are known to produce. The fixtures were
 * corrected after the first run of these checks, so both lists are empty;
 * anything that appears here later is a change in what we report.
 */
const KNOWN_WARNINGS: Record<string, string[]> = {
  side_emberwake: [],
  top_lanternfox: [],
};

describe("fixtures", () => {
  for (const name of Object.keys(FIXTURES)) {
    it(`${name} has no errors and only its known warnings`, () => {
      const { spec, issues } = staticCheck(FIXTURES[name]!);
      expect(errors(issues), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.fixed), "a clean fixture needs no fixes").toEqual([]);
      expect(issues.map((i) => `${i.code} ${i.path}`).sort()).toEqual([...KNOWN_WARNINGS[name]!].sort());
      expect(spec).toEqual(FIXTURES[name]);
    });

    it(`${name}: the search is complete, winnable and fast`, () => {
      const model = buildModel(FIXTURES[name]!);
      search(model); // warm the JIT, as a long-lived worker would be
      const runs = [0, 1, 2].map(() => search(buildModel(FIXTURES[name]!)));
      const best = Math.min(...runs.map((r) => r.ms));
      const r = runs[0]!;
      expect(r.complete).toBe(true);
      expect(r.winning.some((i) => r.nodes[i]!.s.won === 1)).toBe(true);
      // About 10 ms warm on an idle machine. The bound is loose so a busy CI runner does not flake.
      expect(best).toBeLessThan(400);
    });
  }

  it("lanternfox's winning trace follows the delivery route", () => {
    const r = search(buildModel(FIXTURES.top_lanternfox!));
    const win = r.winning.find((i) => r.nodes[i]!.s.won === 1)!;
    const steps = trace(r.nodes, win);
    const at = (label: string) => steps.findIndex((s) => s.startsWith(label));
    expect(at("talk to postmaster_ode")).toBeGreaterThanOrEqual(0);
    expect(at("talk to postmaster_ode")).toBeLessThan(at("talk to miller_ghost"));
    expect(steps[steps.length - 1]).toBe("defeat boss the_unread");
  });

  it("fixed output is stable: a second pass fixes nothing", () => {
    const s = fixture("side_emberwake");
    s.bosses[0]!.phases[1]!.untilHpPct = 10;
    s.regions[2]!.beats.splice(1, 1);
    s.enemies[0]!.drops.push({ item: "nope", chance: 1 });
    const first = staticCheck(s);
    expect(first.issues.filter((i) => i.fixed).length).toBe(3);
    const second = staticCheck(first.spec);
    expect(second.issues.filter((i) => i.fixed)).toEqual([]);
  });

  it("publishes the model and search result for later stages", () => {
    const ctx = runStatic(FIXTURES.side_emberwake!);
    const notes = ctx.notes.get("progress") as { result: { nodes: unknown[] } };
    expect(notes.result.nodes.length).toBeGreaterThan(0);
  });
});
