import { describe, expect, it } from "vitest";
import { enemy, entity, testSpec, testState } from "../testkit";
import { COMBAT_HOLD, COMBAT_RADIUS, MoodDirector } from "./director";

// top_lanternfox: title cozy, explore mysterious, combat tense, boss epic.
const spec = testSpec();
const boss = { ref: "b", name: "B", title: "", hp: 10, maxHp: 10, phase: 0, phases: 2 };

describe("MoodDirector", () => {
  it("plays the title mood on the title and intro screens", () => {
    const d = new MoodDirector(spec);
    expect(d.update(testState({ mode: "title" }), [], 0)).toBe("cozy");
    expect(d.update(testState({ mode: "intro" }), [], 1)).toBe("cozy");
  });

  it("explores by default and honours a rule's set_music over explore", () => {
    const d = new MoodDirector(spec);
    expect(d.update(testState(), [], 0)).toBe("mysterious");
    expect(d.update(testState({ music: "eerie" }), [], 1)).toBe("eerie");
    // Unknown or empty values fall back to explore.
    expect(d.update(testState({ music: "not_a_mood" }), [], 2)).toBe("mysterious");
  });

  it("plays the boss mood while a boss is active, above combat and overrides", () => {
    const d = new MoodDirector(spec);
    const fight = [entity({}), enemy(2, 12, { anim: "attack" })];
    expect(d.update(testState({ boss, music: "eerie", entities: fight }), [], 0)).toBe("epic");
  });

  it("enters combat when a nearby hostile is attacking, not when one merely wanders near", () => {
    const d = new MoodDirector(spec);
    expect(d.update(testState({ entities: [entity({}), enemy(2, 13)] }), [], 0)).toBe("mysterious");
    expect(d.update(testState({ entities: [entity({}), enemy(2, 13, { anim: "tell" })] }), [], 0.1)).toBe("tense");
  });

  it("treats hits on enemies and hurts as engagement", () => {
    const d = new MoodDirector(spec);
    const st = testState({ entities: [entity({}), enemy(2, 13)] });
    expect(d.update(st, [{ t: "hit", target: 2, source: 1, dmg: 5, x: 13, y: 5, crit: false, element: "none", killed: false }], 0)).toBe("tense");
  });

  it("enters combat when a crowd closes in", () => {
    const d = new MoodDirector(spec);
    const crowd = [entity({}), enemy(2, 12), enemy(3, 13), enemy(4, 8)];
    expect(d.update(testState({ entities: crowd }), [], 0)).toBe("tense");
  });

  it("ignores far, dead, hidden or friendly entities", () => {
    const d = new MoodDirector(spec);
    const ents = [
      entity({}),
      enemy(2, 10 + COMBAT_RADIUS + 1, { anim: "attack" }),
      enemy(3, 12, { anim: "attack", hp: 0 }),
      enemy(4, 12, { anim: "hidden" }),
      enemy(5, 12, { anim: "attack", flags: 0 }),
      entity({ id: 6, kind: "npc", x: 11, anim: "attack" }),
    ];
    expect(d.update(testState({ entities: ents }), [], 0)).toBe("mysterious");
  });

  it("holds combat for a while after the fight so music does not flap", () => {
    const d = new MoodDirector(spec);
    d.update(testState({ entities: [entity({}), enemy(2, 12, { anim: "attack" })] }), [], 10);
    const calm = testState();
    expect(d.update(calm, [], 10 + COMBAT_HOLD - 0.5)).toBe("tense");
    expect(d.update(calm, [], 10 + COMBAT_HOLD + 0.1)).toBe("mysterious");
  });

  it("plays triumphant on a win and the title mood after a loss", () => {
    const d = new MoodDirector(spec);
    expect(d.update(testState({ mode: "won" }), [], 0)).toBe("triumphant");
    expect(d.update(testState({ mode: "lost" }), [], 0)).toBe("cozy");
  });

  it("keeps the current mood through dialogue, shops and level-up menus", () => {
    const d = new MoodDirector(spec);
    for (const mode of ["dialogue", "shop", "levelup", "transition", "dead"] as const) {
      expect(d.update(testState({ mode }), [], 0)).toBe("mysterious");
    }
  });
});
