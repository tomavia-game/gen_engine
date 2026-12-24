import { describe, expect, it } from "vitest";
import type { ChecklistItem } from "@gen/spec";
import { evaluateChecklist, evaluateItem } from "./checklist";
import { fixture, make } from "./testkit";

const item = (check: ChecklistItem["check"], ref = "", n = 0): ChecklistItem => ({ id: `c_${check}`, text: check, check, ref, n });

describe("checklist", () => {
  it("both fixtures meet their own briefs", () => {
    for (const name of ["side_emberwake", "top_lanternfox"] as const) {
      const results = evaluateChecklist(fixture(name));
      expect(results.filter((r) => !r.pass), name).toEqual([]);
    }
  });

  const side = fixture("side_emberwake");
  const top = fixture("top_lanternfox");
  const cases: [ChecklistItem, ReturnType<typeof fixture>, boolean][] = [
    [item("has_ability", "dash"), side, true],
    [item("has_ability", "glide"), side, false],
    [item("min_regions", "", 3), side, true],
    [item("min_regions", "", 4), side, false],
    [item("min_enemies", "", 5), side, true],
    [item("min_enemies", "", 6), side, false],
    [item("has_boss"), side, true],
    [item("has_boss", "the_unread"), side, false],
    [item("boss_min_phases", "the_unread", 3), top, true],
    [item("boss_min_phases", "the_unread", 4), top, false],
    [item("min_npcs", "", 4), top, true],
    [item("min_npcs", "", 2), side, false],
    [item("has_objective", "deliver", 3), top, true],
    [item("has_objective", "defend"), top, false],
    [item("min_quests", "", 2), side, true],
    [item("min_quests", "", 2), top, false],
    [item("has_choice"), top, true],
    [item("has_shop"), top, true],
    [item("has_shop"), side, false],
    [item("has_upgrades"), side, true],
    [item("has_upgrades"), top, false],
    [item("uses_archetype", "spawner"), top, true],
    [item("uses_archetype", "spawner"), side, false],
    [item("uses_layout", "side_vertical"), side, true],
    [item("uses_layout", "top_arena"), top, false],
    [item("uses_weapon_kind", "melee_swing"), side, true],
    [item("uses_weapon_kind", "boomerang"), side, false],
    [item("has_item_kind", "currency"), top, true],
    [item("has_item_kind", "currency"), side, false],
    [item("min_dialogue_nodes", "", 7), side, true],
    [item("min_dialogue_nodes", "", 30), side, false],
    [item("has_waves"), side, false],
    [item("manual"), side, true],
  ];
  for (const [c, spec, pass] of cases) {
    it(`${c.check} ${c.ref} ${c.n} → ${pass}`, () => {
      const r = evaluateItem(spec, c);
      expect(r.pass, r.note).toBe(pass);
      expect(r.note.length).toBeGreaterThan(0);
    });
  }

  it("has_waves passes when a region has waves", () => {
    const s = fixture("side_emberwake");
    s.regions[2]!.beats.splice(1, 0, { beat: "waves", ref: "" });
    s.regions[2]!.waves = { count: 3, seconds: 20 };
    expect(evaluateItem(s, item("has_waves")).pass).toBe(true);
  });

  it("has_waves counts waves, not the places that run them (#329)", () => {
    const s = fixture("side_emberwake");
    s.regions[2]!.beats.splice(1, 0, { beat: "waves", ref: "" });
    s.regions[2]!.waves = { count: 10, seconds: 20 };
    expect(evaluateItem(s, item("has_waves", "", 10))).toMatchObject({ pass: true, note: "10 waves in 1 region (need 10)" });
    expect(evaluateItem(s, item("has_waves", "", 11)).pass).toBe(false);
    s.regions[1]!.beats.splice(1, 0, { beat: "waves", ref: "" });
    s.regions[1]!.waves = { count: 1, seconds: 20 };
    expect(evaluateItem(s, item("has_waves", "", 11)).pass).toBe(true);
    expect(evaluateItem(s, item("has_objective", "survive", 10)).pass).toBe(false);
    s.quests[0]!.stages.push({ text: "Survive 10 waves", objective: { type: "survive", ref: "", to: "", n: 10 }, then: [] });
    expect(evaluateItem(s, item("has_objective", "survive", 10)).pass).toBe(true);
    for (const r of s.regions) delete r.waves;
    expect(evaluateItem(s, item("has_objective", "survive", 10)).pass).toBe(false);
  });

  it("an objective's and an item kind's count is of things, not of stages and definitions (#329)", () => {
    const s = fixture("side_emberwake");
    for (const q of s.quests) q.stages = q.stages.filter((x) => x.objective.type !== "deliver");
    s.items.push({ ...structuredClone(s.items[0]!), id: "sealed_letter", name: "Sealed Letter", kind: "quest", ref: "" });
    s.items = s.items.filter((i) => i.kind !== "quest" || i.id === "sealed_letter");
    s.quests[0]!.stages.push({ text: "Bring 5 letters", objective: { type: "deliver", ref: "sealed_letter", to: "x", n: 5 }, then: [] });
    expect(evaluateItem(s, item("has_objective", "deliver", 5)).pass).toBe(true);
    expect(evaluateItem(s, item("has_objective", "deliver", 6)).pass).toBe(false);
    expect(evaluateItem(s, item("has_item_kind", "quest")).pass).toBe(true);
    expect(evaluateItem(s, item("has_item_kind", "quest", 5)).pass).toBe(false);
    for (let k = 0; k < 5; k++) s.regions[0]!.beats.push({ beat: "treasure", ref: "sealed_letter" });
    expect(evaluateItem(s, item("has_item_kind", "quest", 5)).pass).toBe(true);
    expect(evaluateItem(s, item("has_item_kind", "quest", 6)).pass).toBe(false);
  });

  describe("has_choice counts only a choice the player can be shown (#315)", () => {
    const start = (id: string) => make.action({ do: "start_dialogue", ref: id });
    const orphaned = () => {
      const s = fixture("top_lanternfox");
      for (const d of s.dialogues) for (const n of d.nodes) n.choices = [];
      s.dialogues.push(make.dialogue({ id: "fate", starts: [{ node: "ask" }], nodes: [{ id: "ask", who: "narrator", text: "Spare it?", choices: [{ text: "Yes", next: "end" }, { text: "No", next: "end" }] }] }));
      return s;
    };
    const passes = (s: ReturnType<typeof orphaned>) => evaluateItem(s, item("has_choice")).pass;
    const boss = () => fixture("top_lanternfox").bosses[0]!.id;

    it("nothing opens it", () => {
      const r = evaluateItem(orphaned(), item("has_choice"));
      expect(r.pass).toBe(false);
      expect(r.note).toContain("fate.ask");
    });

    it("a person, a rule, a quest stage or another conversation opens it", () => {
      const person = orphaned();
      person.npcs[0]!.dialogue = "fate";
      const rule = orphaned();
      rule.rules.push(make.rule({ id: "open_fate", on: "boss_defeated", ref: boss(), do: [start("fate")] }));
      const stage = orphaned();
      stage.quests[0]!.stages[0]!.then.push(start("fate"));
      const talk = orphaned();
      talk.dialogues.find((d) => d.id === talk.npcs[0]!.dialogue)!.nodes[0]!.do.push(start("fate"));
      for (const s of [person, rule, stage, talk]) expect(passes(s)).toBe(true);
    });

    it("a rule that never fires, a person who stands nowhere, or a node no start leads to does not", () => {
      const rule = orphaned();
      rule.rules.push(make.rule({ id: "open_fate", on: "boss_defeated", ref: boss(), if: [{ test: "flag", ref: "never_set", op: "is" }], do: [start("fate")] }));
      const person = orphaned();
      person.npcs.push(make.npc({ id: "ghost", name: "Ghost", region: "nowhere", dialogue: "fate" }));
      const node = orphaned();
      node.npcs[0]!.dialogue = "fate";
      const d = node.dialogues.find((x) => x.id === "fate")!;
      d.nodes.push({ ...structuredClone(d.nodes[0]!), id: "hello", choices: [] });
      d.starts[0]!.node = "hello";
      for (const s of [rule, person, node]) expect(passes(s)).toBe(false);
    });
  });
});
