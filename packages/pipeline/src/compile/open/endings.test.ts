import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { unreachableEndings } from "@gen/verify";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { closeLabel } from "./endings";

const fromFixture = (spec: GameSpec): Authoring => {
  const d = JSON.parse(JSON.stringify(decompile(spec))) as ReturnType<typeof decompile>;
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};
type RawDialogue = { id: string; starts: { node: string; if: unknown[] }[]; nodes: { id: string; next: string; choices: { text: string; do: { do: string; ref: string }[] }[] }[] };
const marrow = (a: Authoring) => ((a.narrative as { dialogues: RawDialogue[] }).dialogues).find((d) => d.id === "marrow_talk")!;
const ledger = (a: Authoring) => a.open!.missions!.missions.find((m) => m.id === "m5b_ledger")! as { desc: string; stages: { type: string; ref: string; text: string }[] };

describe("the choice an ending reads is put to the player before the end (issue #40)", () => {
  it("a choice that opens only after the finale moves into the story mission that promises it", () => {
    const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    marrow(a).starts[0]!.if = [{ test: "quest", ref: "m6_finale", op: "done", n: 0 }];
    const { spec, repairs } = compile(a);
    expect(unreachableEndings(spec)).toEqual([]);
    const q = spec.quests.find((x) => x.id === "m5b_ledger")!;
    // Its first talk with Marrow had nothing new to say any more, so compile dropped it; the mission's text decides.
    const st = q.stages.find((x) => x.objective.type === "choice")!;
    expect(st).toBeDefined();
    const d = spec.dialogues.find((x) => x.id === "marrow_talk")!;
    expect(d.starts[0]).toMatchObject({ node: "deal", if: [{ test: "quest", ref: "m5b_ledger", op: "active" }, { test: "flag", op: "not" }] });
    for (const c of d.nodes.find((n) => n.id === "deal")!.choices) expect(c.do.some((x) => x.do === "set_flag" && x.ref === st.objective.ref)).toBe(true);
    expect(repairs.some((r) => /ending gulls: its choice/.test(r))).toBe(true);
  });

  it("a choice only in an offer conversation becomes a choice stage of the mission that promised it, and the offer no longer leads into it", () => {
    const a = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    const d0 = marrow(a);
    // Fog and Rye: the offer line leads into the choice; the mission's own stages have none.
    d0.starts[0] = { node: "offer", if: [{ test: "quest", ref: "m5_relays", op: "done", n: 0 }, { test: "quest", ref: "m5b_ledger", op: "inactive", n: 0 }] };
    d0.nodes.push({ id: "offer", who: "captain_marrow", text: "Meet me at Gull Hall.", emote: "neutral", next: "deal", choices: [], do: [] } as never);
    ledger(a).stages[0] = { ...ledger(a).stages[0]!, type: "reach", ref: "gull_hall", text: "Go to Gull Hall" };
    const before = compile(fromFixture(OPEN_FIXTURES.open_saltmarrow!)).spec;
    expect(unreachableEndings(before)).toEqual([]);
    const { spec } = compile(a);
    expect(unreachableEndings(spec)).toEqual([]);
    const q = spec.quests.find((x) => x.id === "m5b_ledger")!;
    const choice = q.stages.find((s) => s.objective.type === "choice");
    expect(choice?.text).toBe("Tell Captain Marrow your choice");
    const d = spec.dialogues.find((x) => x.id === "marrow_talk")!;
    expect(d.nodes.find((n) => n.id === "offer")!.next).toBe("end");
  });

  it("an option label cut inside its bracket is closed at its last whole clause", () => {
    expect(closeLabel("Give it to Sal (his crew fights beside you in the Cannery, he takes half the")).toBe("Give it to Sal (his crew fights beside you in the Cannery)");
    expect(closeLabel("Keep it (Maggie buys you")).toBe("Keep it");
    expect(closeLabel("Keep it (Maggie buys you a vest)")).toBe("Keep it (Maggie buys you a vest)");
  });

  it("the reference games are left as written", () => {
    for (const f of Object.values(OPEN_FIXTURES)) {
      const { repairs } = compile(fromFixture(f));
      expect(repairs.filter((r) => /its choice .* was never put/.test(r))).toEqual([]);
    }
  });
});
