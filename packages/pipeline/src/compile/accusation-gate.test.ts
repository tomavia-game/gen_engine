/**
 * The accusation cannot be reached before its stages are done (review of c453617a, finding 4), on the
 * detective evidence record: (a) the accusation's start is the conversation's last start, which the sim
 * takes when no start's conditions hold; (b) the accusation is reached through another node, not a start;
 * (c) the ladder's logic rung keeps the gate. What the sim does with these specs is played in
 * packages/verify/src/accusation-gate.test.ts on the specs `gateVariant` writes.
 */
import { describe, expect, it } from "vitest";
import { logicFix } from "../stages/logic";
import { gateVariant, readyFlag } from "./gate-variants";
import { NOT_YET_LINE } from "./questioning";

describe("the accusation waits for its stages however it is reached", () => {
  it("(a) its start is the last start: it waits for the stages and a plain 'not yet' start comes after it", () => {
    const s = gateVariant("last");
    const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
    const i = d.starts.findIndex((st) => st.node === "accuse");
    expect(d.starts[i]!.if).toContainEqual(expect.objectContaining({ test: "flag", ref: readyFlag(s), op: "is" }));
    expect(i).toBeLessThan(d.starts.length - 1);
    const last = d.starts[d.starts.length - 1]!;
    expect(last.if).toEqual([]);
    expect(d.nodes.find((n) => n.id === last.node)!.text).toBe(NOT_YET_LINE);
  });

  it("(b) reached by a choice from an ungated start: that choice waits for the stages", () => {
    const s = gateVariant("choice");
    const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
    const via = d.nodes.flatMap((n) => n.choices).filter((c) => c.next === "accuse");
    expect(via.length).toBeGreaterThan(0);
    for (const c of via) expect(c.if).toContainEqual(expect.objectContaining({ test: "flag", ref: readyFlag(s), op: "is" }));
  });

  it("(b) reached by a node's next: that node ends instead, and a gated start leads in", () => {
    const s = gateVariant("next");
    const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
    expect(d.nodes.some((n) => n.next === "accuse")).toBe(false);
    expect(d.starts.find((st) => st.node === "accuse")!.if).toContainEqual(expect.objectContaining({ test: "flag", ref: readyFlag(s) }));
  });

  it("a node whose only choice leads to the accusation gets one open 'Not yet.' choice to the plain line", () => {
    const s = gateVariant("only-choice");
    const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
    const greet = d.nodes.find((n) => n.choices.some((c) => c.next === "accuse"))!;
    const open = greet.choices.filter((c) => !c.if.some((x) => x.test === "flag" && x.ref === readyFlag(s)));
    expect(open.map((c) => c.text)).toEqual(["Not yet."]);
    expect(d.nodes.find((n) => n.id === open[0]!.next)!.text).toBe(NOT_YET_LINE);
  });

  it("a node that already had an open choice gets none", () => {
    const s = gateVariant("choice");
    const d = s.dialogues.find((x) => x.id === "mrs_crane_talk")!;
    const greet = d.nodes.find((n) => n.choices.some((c) => c.next === "accuse"))!;
    expect(greet.choices.map((c) => c.text)).toEqual(["I am ready to name the thief", "Not yet"]);
  });

  it("(c) the logic rung keeps the gate: a flag a stage sets is not 'a condition nothing can satisfy'", () => {
    for (const shape of ["last", "choice", "next", "only-choice"] as const) {
      const s = gateVariant(shape);
      const out = logicFix.apply(s).spec;
      const d = out.dialogues.find((x) => x.id === "mrs_crane_talk")!;
      const conds = [...d.starts.flatMap((st) => st.if), ...d.nodes.flatMap((n) => n.choices.flatMap((c) => c.if))];
      expect(conds.some((c) => c.test === "flag" && c.ref === readyFlag(out)), shape).toBe(true);
    }
  });
});
