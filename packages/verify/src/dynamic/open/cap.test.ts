/** The cap of a mission with an escape stage counts the designed decay of the game's highest wanted level. */
import { describe, expect, it } from "vitest";
import { parseSpec, WANTED } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { missionPlan } from "../../open/plan";
import { OPEN_CAPS, escapeTime, missionCap } from "./playtest";

describe("mission cap and escape stages", () => {
  const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
  const plan = missionPlan(spec);
  const law = spec.open!.wanted!.faction;
  const max = spec.open!.wanted!.max;
  const decay = (WANTED.escape as readonly number[]).slice(1, max + 1).reduce((a, b) => a + b, 0);

  it("a mission without an escape stage keeps its cap", () => {
    const start = plan.missions.find((m) => m.kind === "story" && !spec.quests.find((q) => q.id === m.quest)!.stages.some((s) => s.objective.type === "escape" || ["gather", "craft", "build"].includes(s.objective.type)))!;
    expect(missionCap(spec, start)).toBe(OPEN_CAPS.story);
  });

  it("an escape from the law adds the decay from the game's highest star, once per escape stage", () => {
    const start = plan.missions.find((m) => m.kind === "story")!;
    const q = spec.quests.find((x) => x.id === start.quest)!;
    const before = missionCap(spec, start);
    const had = q.stages.filter((s) => s.objective.type === "escape").length;
    q.stages.push({ ...structuredClone(q.stages[0]!), objective: { type: "escape", ref: law, to: "", n: 1 }, begin: [], then: [] });
    expect(escapeTime(spec, q)).toBe((had + 1) * decay);
    expect(missionCap(spec, start)).toBe(before + decay);
    // Four stars: 8 + 12 + 18 + 24 = 62 s; a story mission's 300 s becomes 362 s.
    if (max === 4) expect(decay).toBe(62);
  });

  it("an escape from a gang, which has no wanted level to wait out, adds nothing", () => {
    const q = structuredClone(spec.quests.find((x) => x.mission?.kind === "story")!);
    q.stages = [{ ...q.stages[0]!, objective: { type: "escape", ref: "not_the_law", to: "", n: 1 } }];
    expect(escapeTime(spec, q)).toBe(0);
  });
});
