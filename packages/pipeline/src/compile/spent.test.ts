/** Compile removes a conversation's advance_quest that talking to that person makes spent (#35). */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile } from "./compile";
import { decompile } from "./decompile";

const advance = { do: "advance_quest", ref: "the_route", n: 0, at: "", text: "" } as GameSpec["dialogues"][number]["nodes"][number]["do"][number];

function lanternfox(): GameSpec {
  // Stage 1 of the_route is "talk postmaster_ode"; Ode's greeting and Fen's greeting both carry advance_quest.
  const s = structuredClone(FIXTURES.top_lanternfox!);
  s.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(advance);
  s.dialogues.find((d) => d.id === "fen_talk")!.nodes[0]!.do.push(advance);
  return s;
}

const adv = (s: GameSpec, dlg: string) => s.dialogues.find((d) => d.id === dlg)!.nodes.flatMap((n) => n.do).filter((a) => a.do === "advance_quest");

describe("spent conversation actions (#35)", () => {
  it("a talk stage's person whose greeting advances the quest compiles without the action; others keep theirs", () => {
    const spec = lanternfox();
    expect(staticCheck(spec).issues.filter((i) => i.code === "quest.action_spent").map((i) => i.path)).toEqual(["dialogues[0].nodes[0].do[0]"]);
    const d = decompile(spec);
    const { spec: out, repairs } = compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
    expect(out.quests.find((q) => q.id === "the_route")!.stages[0]!.objective).toMatchObject({ type: "talk", ref: "postmaster_ode" });
    expect(adv(out, "ode_talk")).toEqual([]);
    expect(adv(out, "fen_talk").length).toBe(1);
    expect(repairs.some((r) => /removed advance_quest the_route/.test(r))).toBe(true);
    expect(staticCheck(out).issues.filter((i) => i.code === "quest.action_spent")).toEqual([]);
  });
});
