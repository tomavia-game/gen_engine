/**
 * What the story has given at a point of it, and the static code for a story stage whose item every source
 * leaves closed there (issue #216, Last Ferry Out; the reduced fixture is loop.fixture.ts).
 */
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "../static";
import { givenAt, questsBefore, reachAt, sourceLoops } from "./held";
import { rivetLoop } from "./loop.fixture";

describe("held at a point of the story", () => {
  it("counts the missions a stage's mission requires, not a later side mission's reward", () => {
    const s = rivetLoop();
    expect([...questsBefore(s, "q3_stone")].sort()).toEqual(["q1_first_light", "q2_shelter", "q2b_hearth"]);
    expect(givenAt(s, { quest: "q1_first_light", stage: 0 }).has("rivet")).toBe(false);
    // The story's own gifts: the side mission is required by no story mission.
    expect(givenAt(s, "story").has("rivet")).toBe(false);
    expect(givenAt(s, "story").has("torch_item")).toBe(true);
    // The mission that requires the side mission holds its reward.
    s.quests.find((q) => q.id === "q3_stone")!.mission!.requires.push({ kind: "quest", ref: "s_scrapyard", n: 1 });
    expect(givenAt(s, { quest: "q3_stone", stage: 0 }).has("rivet")).toBe(true);
    expect(givenAt(s, { quest: "q2_shelter", stage: 0 }).has("rivet")).toBe(false);
  });

  it("reaches nothing of the loop from bare hands, and everything once a Rivet is held", () => {
    const s = rivetLoop();
    const given = givenAt(s, { quest: "q1_first_light", stage: 0 });
    const have = reachAt(s, given, new Set());
    expect(have.has("plank")).toBe(true);
    expect(have.has("rivet")).toBe(false);
    expect(have.has("wood_pick")).toBe(false);
    expect(reachAt(s, new Set([...given, "rivet"]), new Set()).has("wood_pick")).toBe(true);
  });

  it("finds the first mission's Rivets closed and hands over what was asked plus the Rivet Press", () => {
    // Every later stage that needs the pick waits on the same Rivets; the first stage is the one to mend.
    const loops = sourceLoops(rivetLoop());
    expect(loops[0]).toMatchObject({ quest: "q1_first_light", si: 0, item: "rivet", hand: "rivet", copies: 3 });
    expect(loops[0]!.why).toMatch(/rusted_hulk needs a pick of tier 1/);
    expect(loops[0]!.why).toMatch(/needs rivet first/);
    expect(loops[0]!.why).toMatch(/only s_scrapyard hands it out, later/);
  });

  it("reports open.source_loop as an error on the stage", () => {
    const issues = staticCheck(rivetLoop()).issues.filter((i) => i.code === "open.source_loop");
    expect(issues[0]).toMatchObject({ path: "quests[0].stages[0].objective", severity: "error" });
    expect(issues[0]!.message).toMatch(/Stage 1 of q1_first_light needs rivet, but at that point of the story every source of it is closed/);
  });

  it("finds nothing in the reference games, nor once the Rivets are handed over at the stage's start", () => {
    for (const f of [OPEN_FIXTURES.open_sundered_vale, OPEN_FIXTURES.open_saltmarrow]) expect(sourceLoops(parseSpec(f))).toEqual([]);
    const s = rivetLoop();
    s.quests[0]!.stages[0]!.begin = [{ do: "give_item", ref: "rivet", n: 3, at: "", text: "" }];
    expect(sourceLoops(s)).toEqual([]);
  });
});
