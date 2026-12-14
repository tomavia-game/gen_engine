/**
 * A detective mystery made by the stand-in models on 2026-12-14 (stream L, phase 3): six guests, clues shown
 * in conversation, an accusation in Ada's conversation where every wrong name loses and "Name Nell" leads to
 * a node that sets the final choice flag and ran `win`. Two compile faults made verify call it unwinnable and
 * the ladder cut it to two places and one person; both are tested here on the authored sections.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runStatic } from "@gen/verify";
import { compile, type Authoring } from "./compile";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/detective-pair.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}

describe("the detective case", () => {
  it("a conversation written for a pair runs for both people (Bea and Wen get no one-line greeting)", () => {
    const r = compile(authored());
    const npc = (id: string) => r.spec.npcs.find((n) => n.id === id)!;
    expect(npc("bea").dialogue).toBe(npc("bea_and_kit").dialogue);
    expect(npc("wen").dialogue).toBe(npc("sol_and_wen").dialogue);
    expect(r.repairs.some((x) => /npc (bea|wen): no dialogue arrived/.test(x))).toBe(false);
  });

  it("a win action where the win quest finishes is dropped, and verify finds the game winnable", () => {
    const r = compile(authored());
    const ret = r.spec.dialogues.find((d) => d.id === "ada")!.nodes.find((n) => n.id === "return_pearls")!;
    expect(ret.do.map((a) => a.do)).not.toContain("win");
    expect(ret.do.some((a) => a.do === "set_flag" && a.ref === "accusation_made")).toBe(true);
    const errors = runStatic(r.spec).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);
    expect(errors).not.toContain("win.unreachable");
    // The wrong names still lose.
    const names = r.spec.dialogues.find((d) => d.id === "ada")!.nodes.find((n) => n.id === "name_guest")!;
    expect(names.choices.filter((c) => c.do.some((a) => a.do === "lose")).length).toBe(2);
  });
});
