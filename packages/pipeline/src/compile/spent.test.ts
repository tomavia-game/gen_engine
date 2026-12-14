/** Compile removes a conversation's advance_quest that talking to that person makes spent (#35). */
import { describe, expect, it } from "vitest";
import { REGIONAL_FIXTURES as FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { SPENT_LINE, dropSpentAdvances } from "./spent";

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
    // A plain build note, never a creator line (it is not in CREATOR_LINES).
    expect(repairs).toContain(`${SPENT_LINE}: postmaster_ode's greeting in ode_talk no longer advances the_route; talking to postmaster_ode already passes that stage, and the engine ignored the action.`);
    expect(staticCheck(out).issues.filter((i) => i.code === "quest.action_spent")).toEqual([]);
  });

  /** the_route rewritten to `stages`, with a quest item no one gives (nothing in the world holds it). */
  function shaped(stages: GameSpec["quests"][number]["stages"]): GameSpec {
    const s = structuredClone(FIXTURES.top_lanternfox!);
    const letter = s.items.find((i) => i.id === "letter_fen")!;
    s.items.push({ ...structuredClone(letter), id: "stray_letter", name: "Stray Letter" });
    s.quests.find((q) => q.id === "the_route")!.stages = stages;
    return s;
  }
  const stage = (objective: Record<string, unknown>, text: string) => ({ text, objective, then: [] }) as unknown as GameSpec["quests"][number]["stages"][number];
  const compiled = (spec: GameSpec) => {
    const d = decompile(spec);
    return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
  };
  const spent = (spec: GameSpec) => staticCheck(spec).issues.filter((i) => i.code === "quest.action_spent");
  /** The compile step alone, on the spec as written (a full compile also places a needed quest item as treasure). */
  const dropped = (spec: GameSpec) => {
    const out = structuredClone(spec);
    dropSpentAdvances(out, () => {});
    return out;
  };

  it("[collect a letter nothing gives, talk to Ode]: Ode's greeting advance is the only way past stage 0, so it stays", () => {
    const spec = shaped([stage({ type: "collect", ref: "stray_letter", n: 1 }, "Find the Stray Letter"), stage({ type: "talk", ref: "postmaster_ode" }, "Talk to Ode")]);
    spec.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(advance);
    expect(spent(spec)).toEqual([]);
    expect(adv(dropped(spec), "ode_talk").length).toBe(1);
  });

  it("[talk to Ode, collect a letter nothing gives]: an advance in a later visit's node (a start gated on a flag) stays", () => {
    const spec = shaped([stage({ type: "talk", ref: "postmaster_ode" }, "Talk to Ode"), stage({ type: "collect", ref: "stray_letter", n: 1 }, "Find the Stray Letter")]);
    spec.dialogues.find((d) => d.id === "ode_talk")!.nodes.find((n) => n.id === "busy")!.do.push(advance);
    expect(spent(spec)).toEqual([]);
    expect(adv(compiled(spec), "ode_talk").length).toBe(1);
  });

  it("[talk to Ode, collect a letter nothing gives]: even the greeting's advance stays (it fires on a second visit, on the collect stage)", () => {
    const spec = shaped([stage({ type: "talk", ref: "postmaster_ode" }, "Talk to Ode"), stage({ type: "collect", ref: "stray_letter", n: 1 }, "Find the Stray Letter")]);
    spec.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(advance);
    expect(spent(spec)).toEqual([]);
    expect(adv(dropped(spec), "ode_talk").length).toBe(1);
  });

  it("[collect a letter Ode gives, talk to Ode]: every other stage passes by itself, so the greeting advance goes", () => {
    const spec = shaped([stage({ type: "collect", ref: "letter_fen", n: 1 }, "Find Fen's letter"), stage({ type: "talk", ref: "postmaster_ode" }, "Talk to Ode")]);
    spec.dialogues.find((d) => d.id === "ode_talk")!.nodes[0]!.do.push(advance);
    expect(spent(spec).length).toBe(1);
    expect(spent(spec)[0]!.message).toMatch(/talking to postmaster_ode already passes this stage; the engine ignores the action there/);
    expect(adv(compiled(spec), "ode_talk")).toEqual([]);
  });
});
