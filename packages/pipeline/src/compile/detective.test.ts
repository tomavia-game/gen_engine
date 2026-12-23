import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runStatic, verify } from "@gen/verify";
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

  it("verify finds the game winnable (the solver settles the accusation's stage before the win action, W1's 3c36f8ed)", () => {
    const r = compile(authored());
    const errors = runStatic(r.spec).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code);
    expect(errors).not.toContain("win.unreachable");
    const names = r.spec.dialogues.find((d) => d.id === "ada")!.nodes.find((n) => n.id === "name_guest")!;
    expect(names.choices.filter((c) => c.do.some((a) => a.do === "lose")).length).toBe(2);
  });

  it("the verify bot questions the guests in order, reveals the First Draft and wins by naming Nell", async () => {
    const { spec } = compile(authored());
    const { report } = await verify(spec, { seeds: [spec.meta.seed], noBalance: true });
    expect(report.playtests.map((p) => p.outcome)).toContain("won");
    expect(report.issues.filter((i) => i.code === "playtest.softlock")).toEqual([]);
  }, 120_000);
});
