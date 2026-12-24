import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck, unreachableEndings } from "@gen/verify";
import { KNOWN_IN_STORED, settleByCode } from "../../stages/repair";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { closeLabel, settleForcedEndings } from "./endings";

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

describe("the player's choice decides the ending, not a set_ending of the finale (issue #40)", () => {
  const smoke = (name: string) => JSON.parse(readFileSync(path.join(__dirname, "../../../smoke-results/round-f", name), "utf8")) as { spec: GameSpec; axes: Authoring["axes"]; sections: object };
  const overridden = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.code === "open.ending_overridden");
  const sets = (s: GameSpec) => JSON.stringify([s.quests, s.dialogues, s.rules]).match(/"set_ending"/g)?.length ?? 0;

  for (const [title, file] of [["Raft Home", "i_wash_up_alone_on_a_tropical_island_after_a_shi.json"], ["Engine Nine", "an_open_world_city_where_i_am_a_firefighter_driv.json"]] as const) {
    it(`${title}: the check reports the shipped game, and the sections compiled again no longer override`, () => {
      const j = smoke(file);
      expect(overridden(j.spec).map((i) => i.severity)).toEqual(["error"]);
      const { spec } = compile({ seed: j.spec.meta.seed, axes: j.axes, ...j.sections } as Authoring);
      expect(overridden(spec)).toEqual([]);
      expect(sets(spec)).toBe(0);
      expect(spec.open!.story!.endings.map((e) => e.id)).toEqual(j.spec.open!.story!.endings.map((e) => e.id));
    });

    it(`${title}: the stored game is settled forward`, () => {
      const stored = parseSpec(smoke(file).spec);
      const r = settleByCode(stored, new Set(["open.ending_overridden"]));
      expect(r.changes).toHaveLength(1);
      expect(overridden(r.spec)).toEqual([]);
      expect(KNOWN_IN_STORED.has("open.ending_overridden")).toBe(true);
    });
  }

  it("an ending only the finale named becomes the one shown when no option names another", () => {
    const s = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const end = (ref: string) => ({ do: "set_ending" as const, ref, n: 0, at: "", text: "" });
    s.open!.story!.endings = [{ id: "gulls", title: "Gulls", text: "The gulls won.", if: [] }, { id: "press", title: "Press", text: "The press won.", if: [] }];
    s.dialogues.find((d) => d.id === "marrow_talk")!.nodes.find((n) => n.id === "deal")!.choices[0]!.do.push(end("gulls"));
    s.quests.find((q) => q.mission?.kind === "finale")!.rewards.unshift(end("press"));
    expect(settleForcedEndings(s)).toHaveLength(1);
    expect(s.open!.story!.endings.map((e) => e.id)).toEqual(["press", "gulls"]);
  });
});
