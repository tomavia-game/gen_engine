/**
 * A mystery you cannot end by guessing (stream L, Milestone 2's evidence run): before the accusation the
 * winning quest asks for every suspect the accusation names to be questioned and every clue their lines
 * wait on to be found, as stages; the accusation is offered only once they are done.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { QUEST_STAGES_MAX } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import { runStatic, verify } from "@gen/verify";
import { compile, type Authoring } from "./compile";
import { questionBeforeAccusing, QUESTION_LINE } from "./questioning";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/detective-evidence.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}
const winQuest = (s: GameSpec) => s.quests.find((q) => q.id === s.win.ref)!;

describe("the accusation comes after the questioning", () => {
  it("every suspect the accusation names is questioned and every clue found, as stages before the choice", () => {
    const r = compile(authored());
    const q = winQuest(r.spec);
    const last = q.stages[q.stages.length - 1]!;
    expect(last.objective.type).toBe("choice");
    // Every guest can be named (#36): six names over two pages of the accusation.
    const pages = r.spec.dialogues.flatMap((d) => d.nodes).filter((n) => /^accuse(_\d+)?$/.test(n.id));
    const suspects = r.spec.npcs.filter((n) => pages.some((p) => p.choices.some((c) => c.text.includes(n.name))));
    expect(suspects.length).toBe(6);
    expect(pages.every((p) => p.choices.length <= 4 && p.choices.some((c) => c.text === "Someone else"))).toBe(true);
    // The quest has room for five of them (QUEST_STAGES_MAX); whoever is the right name is among those questioned.
    const talked = new Set(q.stages.filter((s) => s.objective.type === "talk").map((s) => s.objective.ref));
    expect(suspects.filter((n) => talked.has(n.id)).length).toBe(5);
    expect(talked.has("mr_penrose")).toBe(true);
    expect(q.stages.length).toBe(QUEST_STAGES_MAX);
    const found = new Set(q.stages.filter((s) => s.objective.type === "collect").map((s) => s.objective.ref));
    for (const id of ["old_photo", "card_marker", "wet_boots", "pearl_clasp"]) expect(found.has(id), id).toBe(true);
    // Each suspect's talk comes after the clue their conversation waits for.
    const at = (t: string, ref: string) => q.stages.findIndex((s) => s.objective.type === t && s.objective.ref === ref);
    expect(at("talk", "mr_penrose")).toBeGreaterThan(at("collect", "pearl_clasp"));
    expect(at("talk", "miss_lark")).toBeGreaterThan(at("collect", "wet_boots"));
    expect(r.repairs).toContain(QUESTION_LINE);
  });

  it("the accusation is offered only when its stage is current", () => {
    const r = compile(authored());
    const q = winQuest(r.spec);
    const ready = `${q.id}_s${q.stages.length - 1}_done`;
    expect(q.stages[q.stages.length - 2]!.then.some((a) => a.do === "set_flag" && a.ref === ready)).toBe(true);
    const d = r.spec.dialogues.find((x) => x.nodes.some((n) => n.id === "accuse"))!;
    expect(d.starts.find((s) => s.node === "accuse")!.if).toContainEqual(expect.objectContaining({ test: "flag", ref: ready }));
  });

  it("the solver finds it winnable in any order of play (no softlock), and the bot wins it", async () => {
    const r = compile(authored());
    const errors = runStatic(r.spec).issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code} ${i.message.slice(0, 120)}`);
    expect(errors.filter((e) => /^(progress\.|win\.|quest\.stage_unreachable)/.test(e))).toEqual([]);
    const { report } = await verify(r.spec, { seeds: [r.spec.meta.seed + 7919], noBalance: true });
    expect(report.playtests.map((p) => p.outcome)).toContain("won");
  }, 180_000);

  it("a game whose winning quest does not end in a choice is unchanged", () => {
    for (const fx of [FIXTURES.side_emberwake!, FIXTURES.top_lanternfox!]) {
      const s = structuredClone(fx);
      const log: string[] = [];
      questionBeforeAccusing(s, (m) => log.push(m));
      expect(log).toEqual([]);
      expect(s).toEqual(fx);
    }
  });
});
