import { describe, expect, it } from "vitest";
import type { ChecklistItem } from "@gen/spec";
import { evaluateChecklist, evaluateItem } from "./checklist";
import { fixture } from "./testkit";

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
});
