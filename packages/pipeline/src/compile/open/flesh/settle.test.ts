import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { settleStages } from "./settle";

/** The survival reference game with a story stage that catches two trout. */
function withCatch(): GameSpec {
  const s = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
  s.quests.find((q) => q.id === "q2b_hearth")!.stages.unshift({ text: "Catch 2 Raw Trout at the river", objective: { type: "collect", ref: "raw_trout", to: "", n: 2 }, then: [] });
  return s;
}
const firstStage = (s: GameSpec) => s.quests.find((q) => q.id === "q2b_hearth")!.stages[0]!;

describe("fishing stages (#26)", () => {
  it("a catch stays a catch when the player can get a rod: nothing is put on the ground", () => {
    const s = withCatch();
    const fixes: string[] = [];
    settleStages(s, null, (m) => fixes.push(m));
    expect(firstStage(s).begin ?? []).not.toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "raw_trout" }));
    expect(fixes.join(" ")).not.toMatch(/raw_trout only grew or was fished/);
  });

  it("with no rod to be had, the catch is put down for the story as before", () => {
    const s = withCatch();
    for (const q of s.quests) q.rewards = q.rewards.filter((a) => a.ref !== "fishing_rod");
    s.recipes = (s.recipes ?? []).filter((r) => r.item !== "fishing_rod");
    const fixes: string[] = [];
    settleStages(s, null, (m) => fixes.push(m));
    expect(firstStage(s).begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "raw_trout", n: 2 }));
  });
});
