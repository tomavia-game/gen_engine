import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { runStatic, staticCheck } from "./static";
import { buildModel } from "./solver/model";
import { search, trace } from "./solver/search";
import { describeIssues, errors, fixture } from "./testkit";

/**
 * Real findings in the reference fixtures. They are warnings, so the fixtures
 * still pass; they are listed here so a change in what we report is visible.
 */
const KNOWN_WARNINGS: Record<string, string[]> = {
  side_emberwake: [
    "flag.unused dialogues[0].nodes[3].do[0]", // knows_boots is set and never read
    "quest.item_unobtainable quests[1].stages[0].objective.ref", // nothing gives ember_shard, so Old Flames cannot finish
    "win.bypass rules", // the relight rule's win can fire with the main quest unfinished (skip Tamsin, climb, win)
    "item.unobtainable items[2]", // heart_berry has no source
    "item.unobtainable items[3]", // ember_shard has no source
  ],
  top_lanternfox: [
    "flag.unused dialogues[2].nodes[1].choices[0].do[0]", // chose_deliver is set and never read
  ],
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

    it(`${name}: the search is complete, winnable and under 50 ms`, () => {
      const model = buildModel(FIXTURES[name]!);
      search(model); // warm the JIT, as a long-lived worker would be
      const runs = [0, 1, 2].map(() => search(buildModel(FIXTURES[name]!)));
      const best = Math.min(...runs.map((r) => r.ms));
      const r = runs[0]!;
      expect(r.complete).toBe(true);
      expect(r.winning.some((i) => r.nodes[i]!.s.won === 1)).toBe(true);
      expect(best).toBeLessThan(50);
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
