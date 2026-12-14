import { describe, expect, it } from "vitest";
import type { Action, Quest, QuestStage, Rule } from "@gen/spec";
import { dropStage, stageRemoved, stagesSplit, talkAddsNothing } from "./stagedrop";

const act = (d: string, ref = "", at = ""): Action => ({ do: d as Action["do"], ref, n: 1, at, text: d === "call" ? "Go." : "" });
const stage = (type: string, ref: string, extra: Partial<QuestStage> = {}): QuestStage => ({ text: `${type} ${ref}`, objective: { type: type as QuestStage["objective"]["type"], ref, to: "", n: 1 }, then: [], ...extra });
const quest = (stages: QuestStage[]): Quest => ({ id: "m", title: "M", desc: "", main: true, auto: false, stages, rewards: [], next: "" } as unknown as Quest);
const rule = (id: string, n: number): Rule => ({ id, on: "quest_stage", ref: "m", n, if: [], do: [act("toast")], once: true });

// Code review 5, e9: a rule on a stage number was left pointing at the wrong stage (or none) after a drop.
describe("rules on a quest's stage numbers follow its stages", () => {
  it("a removed stage moves later rules down; its own rule fires with the stage before, or when the quest starts", () => {
    const rules = [rule("one", 1), rule("two", 2), rule("three", 3), { ...rule("other", 3), ref: "x" }];
    stageRemoved(rules, "m", 1, "before");
    expect(rules.map((r) => [r.on, r.n])).toEqual([["quest_stage", 1], ["quest_stage", 1], ["quest_stage", 2], ["quest_stage", 3]]);
    const first = [rule("one", 1), rule("two", 2)];
    stageRemoved(first, "m", 0, "before");
    expect(first.map((r) => [r.on, r.n])).toEqual([["quest_started", 0], ["quest_stage", 1]]);
    // Merged into the stage after it: its rule waits for the merged stage.
    const merged = [rule("one", 1), rule("two", 2), rule("three", 3)];
    stageRemoved(merged, "m", 0, "with_next");
    expect(merged.map((r) => r.n)).toEqual([1, 1, 2]);
  });

  it("a stage split in parts: its rule waits for the last part, later rules move up", () => {
    const rules = [rule("one", 1), rule("two", 2), rule("three", 3)];
    stagesSplit(rules, "m", 1, 3);
    expect(rules.map((r) => r.n)).toEqual([1, 4, 5]);
  });

  it("dropping the last stage keeps a rule on it firing when the quest ends", () => {
    const q = quest([stage("talk", "a"), stage("reach", "b")]);
    const rules = [rule("end", 2)];
    dropStage(q, 1, { rules });
    expect(rules[0]!.n).toBe(1);
    expect(q.stages).toHaveLength(1);
  });
});

// Code review 5, e10: at most two begin actions were carried and the rest lost silently; all of them were lost with a last stage.
describe("dropStage keeps what the stage did", () => {
  it("carries every begin action to the stage after it, and its completion actions to the stage before", () => {
    const q = quest([stage("talk", "a"), stage("reach", "b", { begin: [act("spawn_enemy", "thug", "x"), act("spawn_vehicle", "van", "x"), act("add_wanted"), act("call", "a")], then: [act("set_flag", "f")] }), stage("defeat", "thug")]);
    dropStage(q, 1);
    expect(q.stages.map((s) => s.objective.ref)).toEqual(["a", "thug"]);
    expect(q.stages[1]!.begin!.map((a) => a.do)).toEqual(["call", "spawn_enemy", "spawn_vehicle", "add_wanted"]);
    expect(q.stages[0]!.then.map((a) => a.do)).toEqual(["set_flag"]);
  });

  it("the last stage: its world actions run when the stage before is done; what it spawned for itself goes, with a line each", () => {
    const fixes: string[] = [];
    const q = quest([stage("talk", "a"), stage("reach", "b", { begin: [act("spawn_enemy", "thug", "x"), act("add_wanted"), act("give_item", "key")], fail: [{ kind: "spotted", ref: "law", n: 0 }] })]);
    dropStage(q, 1, { fix: (m) => fixes.push(m) });
    expect(q.stages[0]!.then.map((a) => a.do)).toEqual(["add_wanted", "give_item"]);
    expect(fixes.some((m) => /spawn_enemy thug was for its removed last stage/.test(m))).toBe(true);
    expect(fixes.some((m) => /spotted fail went with it/.test(m))).toBe(true);
  });

  it("a call that has no stage to ride with is named", () => {
    const fixes: string[] = [];
    const q = quest([stage("talk", "a"), stage("reach", "b", { begin: [act("call", "a")] }), stage("reach", "c", { begin: [act("call", "c")] })]);
    dropStage(q, 1, { fix: (m) => fixes.push(m) });
    expect(fixes.some((m) => /the call from a for the removed stage/.test(m))).toBe(true);
  });
});

// Code review 5, e11: each talk in a mission is a conversation of its own.
describe("talkAddsNothing", () => {
  it("a second plain talk adds nothing; one that asks something new, acts or can fail does", () => {
    const a = stage("talk", "dix", { text: "Talk to Dix at the armory" });
    expect(talkAddsNothing(a, stage("talk", "dix", { text: "Talk to Dix" }))).toBe(true);
    expect(talkAddsNothing(a, stage("talk", "dix", { text: "Talk to Dix", begin: [act("call", "dix")] }))).toBe(true);
    expect(talkAddsNothing(a, stage("talk", "dix", { text: "Ask Dix about the relay codes" }))).toBe(false);
    expect(talkAddsNothing(a, stage("talk", "dix", { text: "Talk to Dix", begin: [act("spawn_enemy", "thug")] }))).toBe(false);
    expect(talkAddsNothing(a, stage("talk", "dix", { text: "Talk to Dix", timer: 2 }))).toBe(false);
    expect(talkAddsNothing(a, stage("talk", "rook", { text: "Talk to Rook" }))).toBe(false);
  });
});
