import { describe, expect, it } from "vitest";
import { isDrawn, parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { FIXTURES } from "@gen/spec/fixtures";
import { decompile } from "../decompile";
import { compile } from "../compile";
import { boldConcept, boldParts } from "../../testing/ideas";
import { bossless, choicesFirst, keepIdeaRefs, type IdeaSection } from "./index";

const side = FIXTURES.side_emberwake!;
const top = FIXTURES.top_lanternfox!;
const made = (spec: GameSpec, idea?: IdeaSection) => {
  const { idea: _idea, ...d } = decompile(spec);
  return compile({ seed: 7, ...d, hud: undefined, ...(idea ? { idea } : {}) });
};
const main = (s: GameSpec) => s.quests.find((q) => q.main)!;

describe("a concept in compile", () => {
  it("a game without one compiles to the same spec and gets none of the new fields", () => {
    const { spec } = made(side);
    for (const k of ["signature", "shape", "endings", "scars"] as const) expect(spec[k]).toBeUndefined();
    expect(spec.meta.guidance).toBeUndefined();
    expect(spec.look.art).toBeUndefined();
    expect(spec.bosses.length).toBe(side.bosses.length);
  });

  it("settles the power, the endings, the look and the screen from it", () => {
    const { spec } = made(side, { concept: boldConcept(side), parts: boldParts(side) });
    expect(spec.signature).toMatchObject({ power: "time_stop", use: "tap", limit: "meter", price: "noise", finale: "escape", name: "Standstill" });
    expect(spec.signature!.twists.map((t) => t.region)).not.toContain(spec.start);
    expect(spec.endings!.map((e) => e.if.length)).toEqual([1, 0]);
    expect(spec.meta.guidance).toBe("goal");
    expect(isDrawn(spec)).toBe(true);
    expect(spec.meta.hud).toMatchObject({ kit: "made", design: { motif: "instrument", words: { health: "Nerve" } } });
    expect(() => parseSpec(spec)).not.toThrow();
  });

  it("has a boss only when the concept is about one", () => {
    const concept = boldConcept(side);
    expect(bossless({ concept })).toBe(true);
    const without = made(side, { concept, parts: boldParts(side) }).spec;
    expect(without.bosses).toEqual([]);
    expect(without.regions.every((r) => !r.boss && r.beats.every((b) => b.beat !== "boss"))).toBe(true);
    expect(main(without).stages.some((s) => s.objective.type === "defeat" && side.bosses.some((b) => b.id === s.objective.ref))).toBe(false);
    expect(without.brief.checklist.some((c) => c.check === "has_boss" || c.check === "boss_min_phases")).toBe(false);
    const withOne = made(side, { concept: boldConcept(side, { boss: "The Warden, who holds the bridge up" }), parts: boldParts(side) }).spec;
    expect(withOne.bosses.length).toBe(side.bosses.length);
  });

  it("reads back what it wrote: the second compile keeps every field", () => {
    const concept = boldConcept(side);
    const first = made(side, { concept, parts: boldParts(side) }).spec;
    const d = decompile(first);
    const again = compile({ seed: 7, ...d, idea: { concept, ...d.idea } }).spec;
    expect(again.signature).toEqual(first.signature);
    expect(again.endings).toEqual(first.endings);
    expect(again.shape).toEqual(first.shape);
    expect(again.look.art).toEqual(first.look.art);
    expect(again.meta.hud).toEqual(first.meta.hud);
    expect(again.bosses).toEqual([]);
  });

  it("builds a heist's main quest from its parts", () => {
    const place = top.regions[top.regions.length - 1]!.id;
    const target = top.items[0]!.id;
    const heist = {
      target, place, out: top.start, trouble: "The lights go out.", troubleDo: [],
      approaches: [{ id: "front", name: "Front door", desc: "Loud.", item: "", via: "", do: [] }, { id: "roof", name: "Roof", desc: "Slow.", item: "", via: "", do: [] }],
      intel: [{ id: "guard_hours", name: "Guard hours", desc: "They change at nine.", region: top.start, at: "", from: top.npcs[0]?.id ?? "", do: [] }],
    };
    const { spec } = made(top, { concept: boldConcept(top, { shape: "heist" }), parts: boldParts(top, { heist } as never) });
    expect(spec.shape).toMatchObject({ kind: "heist", place, target });
    expect(main(spec).stages.some((s) => s.objective.type === "collect" && s.objective.ref === target)).toBe(true);
    expect(main(spec).stages[main(spec).stages.length - 1]!.objective.type).not.toBe("defeat");
  });

  it("falls back to a journey when a shape names nothing that exists, and says so", () => {
    const { spec, repairs } = made(top, { concept: boldConcept(top, { shape: "case" }), parts: boldParts(top) });
    expect(spec.shape).toEqual({ kind: "journey" });
    expect(repairs.some((r) => /shape: case could not be built/.test(r))).toBe(true);
  });

  it("fills the gaps when the parts were not written", () => {
    const { spec } = made(side, { concept: boldConcept(side), parts: {} });
    expect(spec.signature?.rule).toBeTruthy();
    expect(spec.signature?.twists).toEqual([]);
  });

  it("drops only what lost its place when a region is cut", () => {
    const { spec } = made(side, { concept: boldConcept(side), parts: boldParts(side) });
    const gone = spec.signature!.twists[0]!.region;
    spec.regions = spec.regions.filter((r) => r.id !== gone);
    const said = keepIdeaRefs(spec);
    expect(said.length).toBeGreaterThan(0);
    expect(spec.signature!.power).toBe("time_stop");
    expect(spec.signature!.twists).toEqual([]);
  });

  it("a rule never ends a game whose ending the engine judges, and a rule that only did that is gone", () => {
    const d = decompile(top);
    const rule = (id: string, acts: object[]) => ({ id, on: "flag_set", ref: "chose_a", n: 0, if: [], do: acts.map((a) => ({ ref: "", n: 0, at: "", text: "", ...a })), once: true });
    const spec = compile({ seed: 7, ...d, hud: undefined, idea: { concept: boldConcept(top, { shape: "clock" }), parts: boldParts(top) }, skeleton: { ...d.skeleton, rules: [
      rule("ends_it", [{ do: "win" }, { do: "add_var", ref: "right", n: 1 }]),
      rule("shuts_it", [{ do: "win" }, { do: "spawn_enemy", ref: top.enemies[0]!.id, n: 1, at: top.start }]),
    ] as never } }).spec;
    expect(spec.rules.some((r) => r.id === "ends_it")).toBe(false);
    expect(spec.rules.flatMap((r) => r.do).some((a) => a.do === "win")).toBe(false);
  });

  it("somebody the story needs never leaves, a gift can be earned, and what they own can be stolen", () => {
    const npc = side.npcs[0]!;
    const gift = side.items[0]!.id;
    const people = [{ npc: npc.id, minds: ["theft" as const], tells: [], leaves: true, gift, warm: "", cold: "", hates: "" }];
    const plotted = structuredClone(side);
    plotted.quests.find((q) => q.main)!.stages.unshift({ text: "Talk", objective: { type: "talk", ref: npc.id, to: "", n: 1 }, then: [] });
    plotted.items.push({ ...plotted.items[0]!, id: "spare_balm", name: "Spare Balm", kind: "heal", ref: "" });
    plotted.objects.push({ ...plotted.objects[0]!, id: "their_box", name: "Their Box", type: "chest", region: npc.region, item: "spare_balm", flag: "", at: "" });
    delete plotted.objects[plotted.objects.length - 1]!.gate;
    const first = made(plotted, { concept: boldConcept(side), parts: boldParts(side, { people }) }).spec;
    const { spec } = compile({ seed: 7, ...decompile(first) });
    const memory = spec.npcs.find((n) => n.id === npc.id)!.memory!;
    expect(memory.leaves).toBe(false);
    expect(memory.minds).toEqual(["theft", "help"]);
    expect(spec.objects.filter((o) => o.owner === npc.id).length).toBe(1);
    const codes = runStatic(spec).issues.map((i) => i.code);
    for (const code of ["regard.gift_unearned", "regard.leaves_needed", "regard.forced_theft", "scar.never", "scar.same_twice"]) expect(codes).not.toContain(code);
  });

  it("the question the main quest waits for is not hidden by what is said to somebody carrying a thing", () => {
    const start = (node: string, test?: string) => ({ node, if: test ? [{ test, ref: "x", op: "ge", n: 1 }] : [] });
    const spec = {
      quests: [{ main: true, stages: [{ objective: { type: "choice", ref: "picked" } }] }],
      dialogues: [{ id: "d", starts: [start("thanks", "has_item"), start("ask", "flag"), start("hello")], nodes: [{ id: "ask", choices: [{ do: [{ do: "set_flag", ref: "picked" }] }] }, { id: "thanks", choices: [] }, { id: "hello", choices: [] }] }],
    } as unknown as GameSpec;
    choicesFirst(spec, () => {});
    expect(spec.dialogues[0]!.starts.map((s) => s.node)).toEqual(["ask", "thanks", "hello"]);
    expect(spec.dialogues[0]!.starts[0]!.if).toContainEqual({ test: "flag", ref: "picked", op: "not", n: 0 });
  });
});
