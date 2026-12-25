import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Cond, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { trimFix } from "../stages/fixes";
import { refreshText } from "../text/stale";
import { holdsWithout } from "./cut-guards";
import { pruneDangling } from "./prune";
import { collectRefs, refExists } from "./refs";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url), "utf8")).spec);
const cond = (test: string, ref: string, op: string, n = 0) => ({ test, ref, op, n }) as Cond;
const act = (d: string, ref: string, n = 0) => ({ do: d, ref, n, at: "", text: "" }) as GameSpec["rules"][number]["do"][number];
const tia = (s: GameSpec) => s.dialogues.find((d) => d.id === "tia_talk")!;

function withPaintQuest(): GameSpec {
  const s = stored();
  s.quests.push({ id: "blue_paint_quest", title: "Bring Blue Paint to Tia", desc: "", main: false, auto: false, stages: [{ text: "Bring the paint", objective: { type: "talk", ref: "tia", to: "", n: 1 }, then: [] }], rewards: [], next: "" } as GameSpec["quests"][number]);
  tia(s).starts = [
    { node: "tia_done", if: [cond("quest", "blue_paint_quest", "done")] },
    { node: "tia_repeat", if: [cond("flag", "met_tia", "is")] },
    { node: "tia_first", if: [] },
  ];
  return s;
}
const cut = (s: GameSpec): GameSpec => {
  const out = trimFix.apply(s).spec;
  expect(out.quests.some((q) => q.id === "blue_paint_quest")).toBe(false);
  expect(collectRefs(out).filter((u) => !refExists(out, u.table, u.ref))).toEqual([]);
  return out;
};

describe("what waited on a cut quest (#300)", () => {
  it("a start that waited for the quest to be done goes with the quest, and so does its line", () => {
    const s = cut(withPaintQuest());
    expect(tia(s).starts.map((x) => x.node)).toEqual(["tia_repeat", "tia_first"]);
    expect(tia(s).nodes.some((n) => n.id === "tia_done")).toBe(false);
    expect(staticCheck(s).issues.filter((i) => i.code === "dialogue.start_shadowed")).toEqual([]);
  });

  it("a start that waited for the quest not to be started keeps its other conditions and loses that one", () => {
    const s = withPaintQuest();
    tia(s).starts[1]!.if.unshift(cond("quest", "blue_paint_quest", "inactive"));
    const out = cut(s);
    expect(tia(out).starts[0]).toEqual({ node: "tia_repeat", if: [cond("flag", "met_tia", "is")] });
  });

  it("several dead starts of one conversation go, and the ones between stay", () => {
    const s = withPaintQuest();
    tia(s).starts.splice(2, 0, { node: "tia_yes", if: [cond("flag", "met_tia", "is"), cond("quest", "blue_paint_quest", "active")] });
    expect(tia(cut(s)).starts.map((x) => x.node)).toEqual(["tia_repeat", "tia_first"]);
  });

  it("a choice and a rule that waited for it go; a rule that waited for it not to be done stays", () => {
    const s = withPaintQuest();
    tia(s).nodes.find((n) => n.id === "tia_choice")!.choices.push({ text: "About the paint", next: "tia_yes", if: [cond("quest", "blue_paint_quest", "active")], do: [] });
    s.rules.push(
      { id: "thanks", on: "enter_region", ref: "dark_tombs", n: 0, if: [cond("quest", "blue_paint_quest", "done")], do: [act("give_item", "date_snack", 1)], once: true } as GameSpec["rules"][number],
      { id: "nudge", on: "enter_region", ref: "dark_tombs", n: 0, if: [cond("quest", "blue_paint_quest", "not")], do: [act("give_item", "date_snack", 1)], once: true } as GameSpec["rules"][number],
    );
    const out = cut(s);
    expect(tia(out).nodes.find((n) => n.id === "tia_choice")!.choices.map((c) => c.text)).toEqual(["Help Tia find the Blue Paint", "Skip the Blue Paint for now"]);
    expect(out.rules.some((r) => r.id === "thanks")).toBe(false);
    expect(out.rules.find((r) => r.id === "nudge")!.if).toEqual([]);
  });

  it("what the story needs is freed, not lost: the only rule that opens the way on", () => {
    const s = withPaintQuest();
    s.objects.find((o) => o.id === "sun_gate_door")!.gate = { kind: "flag", ref: "gate_ready", n: 1 };
    s.rules.push({ id: "ready", on: "enter_region", ref: "dark_tombs", n: 0, if: [cond("quest", "blue_paint_quest", "done")], do: [act("set_flag", "gate_ready")], once: true } as GameSpec["rules"][number]);
    expect(cut(s).rules.find((r) => r.id === "ready")!.if).toEqual([]);
  });

  it("a conversation with no other way in keeps its only start", () => {
    const s = withPaintQuest();
    tia(s).starts = [{ node: "tia_done", if: [cond("quest", "blue_paint_quest", "done")] }];
    expect(tia(cut(s)).starts).toEqual([{ node: "tia_done", if: [] }]);
  });

  it("a cut item counts as none held", () => {
    expect(["ge", "gt", "is"].map((op) => holdsWithout(cond("has_item", "x", op, 1)))).toEqual([false, false, false]);
    expect(["lt", "le", "ne", "not"].map((op) => holdsWithout(cond("has_item", "x", op, 1)))).toEqual([true, true, true, true]);
  });

  it("the text pass drops a line about an item only an unreachable line could give", () => {
    const s = stored();
    expect(tia(s).nodes.find((n) => n.id === "tia_done")!.text).toContain("Cat Bell");
    refreshText(s, withPaintQuest());
    expect(tia(s).nodes.find((n) => n.id === "tia_done")!.text).not.toContain("Cat Bell");
  });

  it("a game with nothing cut is not touched", () => {
    const s = stored();
    const before = JSON.stringify(s);
    pruneDangling(s, () => {});
    expect(JSON.stringify(s)).toBe(before);
  });
});
