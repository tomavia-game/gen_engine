import { describe, expect, it } from "vitest";
import { SIM_SWITCH_STAYS, type Spawn } from "@gen/spec";
import { Game } from "../game";
import { OBJECT_IMPLS } from ".";
import type { Entity } from "../entity";
import { asciiWorld, run } from "../testing";
import { bareSpec } from "../test-utils";

const MAP = `
  ##############
  #............#
  #..P.........#
  #............#
  ##############`;
const FLAG = "marsh_road_lever_1";
const at = (ref: string): Spawn[] => [
  { uid: "sw", kind: "object", ref, x: 5.5, y: 2.5, objectType: "switch", props: { flag: FLAG } },
  { uid: "dr", kind: "object", ref: "door", x: 9.5, y: 2.5, objectType: "door", props: { gate: { kind: "flag", ref: FLAG, n: 1 } } } as unknown as Spawn,
];

function game(sim: number, ref = "switch", activate = false): { g: Game; sw: Entity; press(): void; shoot(): boolean; open(): boolean } {
  const spec = bareSpec("top", (s) => {
    s.meta.sim = sim;
    s.objects = ref === "switch" ? [] : [{ id: ref, type: "switch", name: "Lamp Switch", look: { tags: "switch" }, region: "marsh_road", at: "", item: "", flag: FLAG, text: "", hidden: false }] as typeof s.objects;
    if (activate) s.quests = [{ id: "main", title: "Main", desc: "", main: true, auto: true, stages: [{ text: "Use 2 switches", objective: { type: "activate", ref: "switch", to: "", n: 2 }, then: [] }], rewards: [], next: "" }];
  });
  const g = new Game({ spec, world: asciiWorld({ id: "marsh_road", region: "marsh_road", view: "top", map: MAP, spawns: at(ref) }), seed: 1, autostart: true });
  run(g, 1);
  const find = (v: string) => (g.state.entities as Entity[]).find((e) => e.variant === v)!;
  const impl = OBJECT_IMPLS.switch!;
  return {
    g, sw: find("switch"),
    press() { if (impl.canUse!(g, find("switch"))) impl.use!(g, find("switch")); run(g, 60); },
    shoot() { const r = impl.hit!(g, find("switch"), 0 as never, undefined as never); run(g, 60); return !!r; },
    open: () => !!find("door").obj!.open,
  };
}

describe("a switch that opened a door of the world stays on", () => {
  it("neither a second press nor a shot shuts the room again", () => {
    const t = game(SIM_SWITCH_STAYS);
    expect(t.open()).toBe(false);
    t.press();
    expect(t.open()).toBe(true);
    t.press();
    expect(t.open()).toBe(true);
    expect(t.shoot()).toBe(false);
    expect(t.open()).toBe(true);
  });

  it("a game proved under an older version plays as before", () => {
    for (const sim of [1, SIM_SWITCH_STAYS - 1]) {
      const t = game(sim);
      t.press();
      expect(t.open()).toBe(true);
      t.press();
      expect(t.open()).toBe(false);
      expect(t.shoot()).toBe(true);
      expect(t.open()).toBe(true);
    }
  });

  it("a switch written into the game, or one a stage counts, still turns off", () => {
    for (const t of [game(SIM_SWITCH_STAYS, "lamp_switch"), game(SIM_SWITCH_STAYS, "switch", true)]) {
      t.press();
      t.press();
      expect(t.sw.obj!.on).toBe(false);
    }
  });

  it("a switch whose flag a rule took back can be used again", () => {
    const t = game(SIM_SWITCH_STAYS);
    t.press();
    t.g.state.flags[FLAG] = false;
    t.press();
    t.press();
    expect(t.open()).toBe(true);
  });
});
