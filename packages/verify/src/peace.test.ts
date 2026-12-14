import { describe, expect, it } from "vitest";
import type { ChecklistItem } from "@gen/spec";
import { evaluateItem } from "./checklist";
import { fightsIn, promisesPeace } from "./peace";
import { fixture } from "./testkit";

const noFighting: ChecklistItem = { id: "c_uses_weapon_kind_none", text: "No fighting: the fox carries only a lantern.", check: "uses_weapon_kind", ref: "none", n: 0 };

describe("the no-fighting promise (study round A, sky-shepherd-02)", () => {
  it("a weapon of kind none does not keep it while the game still has fights", () => {
    // The shape Woolwind and the stored paper-boat games shipped in: a "no attack" weapon, and a sword and a boss besides.
    const s = fixture("top_lanternfox");
    s.brief.checklist.push(noFighting);
    s.weapons.push({ ...s.weapons[0]!, id: "no_attack", name: "No Attack", kind: "none" });
    s.player.secondary = "no_attack";
    const r = evaluateItem(s, noFighting);
    expect(r.pass).toBe(false);
    expect(r.note).toMatch(/^the game has fighting: /);
    expect(fightsIn(s).some((f) => f.kind === "boss")).toBe(true);
  });

  it("is kept when nothing in the game is a fight", () => {
    const s = fixture("top_lanternfox");
    s.brief.checklist.push(noFighting);
    for (const w of s.weapons) w.kind = "none";
    s.regions.forEach((r) => {
      r.boss = "";
      r.beats = r.beats.filter((b) => b.beat !== "boss" && b.beat !== "combat_room" && b.beat !== "miniboss" && b.beat !== "waves");
      for (const c of r.connections) if (c.gate?.kind === "boss" || c.gate?.kind === "clear") delete c.gate;
    });
    s.bosses = [];
    s.win = { ...s.win, kind: "quest", ref: s.quests[0]!.id };
    for (const q of s.quests) q.stages = q.stages.filter((st) => st.objective.type !== "defeat" && st.objective.type !== "clear");
    expect(promisesPeace(s)).toBe(true);
    expect(fightsIn(s)).toEqual([]);
    expect(evaluateItem(s, noFighting).pass).toBe(true);
  });

  it("other weapon kinds read in plain grammar", () => {
    const r = evaluateItem(fixture("side_emberwake"), { id: "c", text: "", check: "uses_weapon_kind", ref: "boomerang", n: 0 });
    expect(r.note).toBe("0 boomerang weapons the player can use (need 1)");
  });
});
