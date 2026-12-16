/**
 * A first story mission whose item only a station made of that item leads to (issue #216, Last Ferry Out: Scrap
 * behind a Workbench that costs Scrap, with an act-2 activity's reward of Scrap counted as held from the start).
 * The reduced fixture is @gen/verify's loop.fixture.ts (the survival reference game, new names, nothing but the
 * loop). Compile sees the loop and mends it; a spec that already went past compile gets the stage rung, which
 * hands the stage what it needs at its start before any mission is cut, and the creator is told in the game's
 * own names.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { sourceLoops, staticCheck } from "@gen/verify";
import { rivetLoop } from "@gen/verify/open/loop.fixture";
import { breakStageCycles, breakToolCycles } from "../compile/open/closure";
import { handOverClosed } from "../compile/open/sources";
import { ladderNote, toolLadder } from "../compile/open/tiers";
import { compile } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { creatorChanges } from "./changes";
import { namedStages, openFailureReason, stageStep } from "./open-ladder";
import { SOURCE_CODES, sourceFix } from "./repair";

const report = (issues: Issue[]): VerifyReport => ({ ok: false, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;
const loopIssues = (s: GameSpec) => staticCheck(parseSpec(s)).issues.filter((i) => i.code === "open.source_loop");
const hulk = (s: GameSpec) => s.blocks!.find((b) => b.id === "rusted_hulk")!;

describe("compile reads what the story has given by then (compile/open/tiers.ts, closure.ts)", () => {
  it("the tool ladder does not count a side mission's reward: the pick is out of reach for want of Rivets", () => {
    const s = rivetLoop();
    expect(toolLadder(s).have.has("rivet")).toBe(false);
    expect(ladderNote(s)).toMatch(/wood_pick out of reach \(lacks rivet\)/);
  });

  it("the cycle breaker sees the loop and mines the Rusted Hulk by hand", () => {
    const s = rivetLoop();
    const lines = breakToolCycles(s);
    expect(lines).toContain("block rusted_hulk: the first Wooden Pick needs its rivet, so it is mined by hand (tier 1 -> 0)");
    expect(hulk(s).tier).toBe(0);
    expect(sourceLoops(s)).toEqual([]);
    expect(breakToolCycles(s)).toEqual([]);
  });

  it("a story stage at its own point: an item only a later story mission gives is mined by hand where it is asked", () => {
    // The pick is handed out by the second story mission, so the tools are whole for the story; the first mission
    // still asks for Rivets it cannot have.
    const s = rivetLoop();
    s.quests.find((q) => q.id === "q2_shelter")!.rewards.push({ do: "give_item", ref: "rivet", n: 4, at: "", text: "" });
    expect(breakToolCycles(s)).toEqual([]);
    const lines = breakStageCycles(s);
    expect(lines.join(" ")).toMatch(/block rusted_hulk: the mission .* needs its rivet, so it is mined by hand \(tier 1 -> 0\)/);
    expect(hulk(s).tier).toBe(0);
  });

  it("a fresh compile of the game mends the loop, and the static check finds nothing", () => {
    const d = decompile(rivetLoop());
    const { spec } = compile({ seed: 7, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open });
    expect(spec.blocks!.find((b) => b.id === "rusted_hulk")!.tier).toBe(0);
    expect(loopIssues(spec as GameSpec)).toEqual([]);
  });
});

describe("the stage rung hands over what a closed source keeps back (compile/open/sources.ts, stages/open-ladder.ts)", () => {
  it("a static open.source_loop names the first mission's stage, and the rung hands over 3 Rivets at its start", () => {
    const s = rivetLoop();
    const issues = loopIssues(s);
    expect(issues[0]!.path).toBe("quests[0].stages[0].objective");
    expect(SOURCE_CODES.has("open.source_loop")).toBe(true);
    const rep = report(issues);
    expect(namedStages(s, rep)[0]).toEqual({ quest: "q1_first_light", stage: 0, direct: true, code: "open.source_loop" });
    const a = stageStep(s, rep, new Map());
    expect(a.kind).toBe("simplify");
    expect(a.changes[0]).toMatch(/^mission q1_first_light stage 1: every source of rivet is closed at this point of the story \(.*\); the stage hands over 3 Rivet at its start$/);
    const q1 = a.spec.quests.find((q) => q.id === "q1_first_light")!;
    expect(q1.stages[0]!.begin).toContainEqual(expect.objectContaining({ do: "give_item", ref: "rivet", n: 3 }));
    // Nothing is cut: every mission and stage is still there, and the loop is gone from the static report.
    expect(a.spec.quests.map((q) => q.id)).toEqual(s.quests.map((q) => q.id));
    expect(q1.stages.map((x) => x.objective.type)).toEqual(s.quests[0]!.stages.map((x) => x.objective.type));
    expect(loopIssues(a.spec)).toEqual([]);
    // The creator reads it in the game's own names.
    expect(creatorChanges(s, a.spec)).toContain(`In "${q1.title}", Bramble now hands you 3 Rivets at the start: there was no way to get it that early in the story.`);
  });

  it("before any model round, sourceFix makes the same hand-over; once made it is a no-op", () => {
    const r = sourceFix.apply(rivetLoop());
    expect(r.changes.some((c) => /hands over 3 Rivet at its start/.test(c))).toBe(true);
    const lines: string[] = [];
    handOverClosed(r.spec, (m) => lines.push(m));
    expect(lines).toEqual([]);
  });

  it("the failure sentence says the item cannot be had yet, not that nothing gives it", () => {
    const s = rivetLoop();
    // The first finding (the later stages that need the pick wait on the same Rivets).
    const rep = report(loopIssues(s).slice(0, 1));
    expect(openFailureReason(s, rep, ["q1_first_light"])).toBe(`We could not make "${s.quests[0]!.title}" playable: what it needs (the Rivet) cannot be had yet at that point of the story, so we stopped instead of publishing a game that cannot be finished.`);
  });
});
