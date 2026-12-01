import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { runStatic, staticCheck } from "./static";
import { buildModel } from "./solver/model";
import { search, trace } from "./solver/search";
import { describeIssues, errors, fixture } from "./testkit";

/**
 * Warnings the reference fixtures are known to produce. The fixtures were
 * corrected after the first run of the structural checks; the plain-text
 * warnings below are real findings on their hand-written text (no goal
 * sentence, ellipses, a quest-giver who never names the place), kept so the
 * fixtures stay byte-identical for published games' sake. Anything else that
 * appears here later is a change in what we report.
 */
const KNOWN_WARNINGS: Record<string, string[]> = {
  // The open-world reference games pass with no warnings at all.
  open_saltmarrow: [],
  open_sundered_vale: [],
  side_emberwake: [
    "text.no_verb quests[1].title",
    "text.quest_giver_vague dialogues[0]",
  ],
  top_lanternfox: [
    "text.no_verb quests[0].title",
    "text.no_verb quests[0].stages[3].text",
    "text.no_verb quests[0].stages[5].text",
    "text.quest_giver_vague dialogues[0]",
    "text.filler_line dialogues[0].nodes[0].text",
    "text.filler_line dialogues[2].nodes[0].text",
    "text.filler_line dialogues[2].nodes[3].text",
    "text.filler_line dialogues[3].nodes[1].text",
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
