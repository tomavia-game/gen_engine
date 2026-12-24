import { describe, expect, it } from "vitest";
import { NO_INPUT, SIM_PLATE_BLOCK, type GameSpec, type Spawn } from "@gen/spec";
import { Game } from "../game";
import { asciiWorld, run } from "../testing";
import { bareSpec } from "../test-utils";

const MAP = `
  ##############
  #......#.....#
  #......#.....#
  #.P..........#
  #......#.....#
  #......#.....#
  ##############`;

const ob = (uid: string, type: string, x: number, y: number, props: Spawn["props"] = {}): Spawn => ({ uid, kind: "object", ref: uid, objectType: type, x: x + 0.5, y: y + 0.5, props });
const PLATE = ob("plate", "pressure_plate", 2, 1, { flag: "held" });
const BLOCK = ob("block", "push_block", 5, 1);
const DOOR = ob("door", "door", 7, 3, { gate: { kind: "flag", ref: "held", n: 1 } });
const PRIZE: Spawn = { uid: "prize", kind: "pickup", ref: "page", x: 10.5, y: 3.5 };

function puzzle(spawns: Spawn[], sim = SIM_PLATE_BLOCK, mut?: (s: GameSpec) => void): Game {
  const spec = bareSpec("top", (s) => {
    s.meta.sim = sim;
    s.items.push({ id: "page", name: "Lost Page", kind: "quest", look: { tags: "page" }, desc: "", ref: "", n: 0 });
    s.quests = [{ id: "main", title: "Pages", desc: "", main: true, auto: true, stages: [{ text: "Get it", objective: { type: "collect", ref: "page", to: "", n: 1 }, then: [] }], rewards: [], next: "" }];
    mut?.(s);
  });
  const g = new Game({ spec, world: asciiWorld({ id: "marsh_road", region: "marsh_road", view: "top", map: MAP, spawns }), seed: 1, autostart: true });
  run(g, 1);
  return g;
}

const put = (g: Game, x: number, y: number) => (g.inject({ pos: { x: x + 0.5, y: y + 0.5 } }), run(g, 31));
const step = (g: Game) => ({ text: g.state.guide?.instruction ?? "", x: g.state.guide?.target?.x, y: g.state.guide?.target?.y });
const PUSH = { text: "Push the block west onto the pressure plate on the Marsh Road.", x: 5.5, y: 1.5 };

describe("a plate a block has to hold (#181)", () => {
  it("marks the block and says which way to push it", () => {
    const g = puzzle([PLATE, BLOCK, DOOR, PRIZE]);
    expect(step(g)).toEqual(PUSH);
    expect(g.state.guide?.reason).toBe("A door on the way opens while its pressure plate is held down.");
  });

  it("stays on the block while the player stands on the plate", () => {
    const g = puzzle([PLATE, BLOCK, DOOR, PRIZE]);
    put(g, 2, 1);
    expect(g.state.flags.held).toBe(true);
    expect(step(g)).toEqual(PUSH);
  });

  it("moves on once the block is on the plate, and stays there when the player walks away", () => {
    const g = puzzle([PLATE, BLOCK, DOOR, PRIZE]);
    put(g, 6, 1);
    for (let i = 0; i < 600 && g.state.entities.find((e) => e.variant === "push_block")!.x > 2.6; i++) g.step({ ...NO_INPUT, moveX: -1 });
    run(g, 31);
    expect(step(g).text).toBe("Pick up the Lost Page on the Marsh Road.");
    put(g, 4, 5);
    expect(step(g)).toMatchObject({ text: "Pick up the Lost Page on the Marsh Road.", x: 10.5 });
  });

  it("marks the plate and moves on with the flag below version 4", () => {
    const g = puzzle([PLATE, BLOCK, DOOR, PRIZE], 3);
    expect(step(g)).toEqual({ text: "Push the block onto the pressure plate on the Marsh Road.", x: 2.5, y: 1.5 });
    put(g, 2, 1);
    expect(step(g).x).toBe(10.5);
  });

  it("asks the player to stand on a plate without a block, as before", () => {
    for (const sim of [3, SIM_PLATE_BLOCK]) {
      const g = puzzle([PLATE, DOOR, PRIZE], sim);
      expect(step(g)).toEqual({ text: "Stand on the pressure plate on the Marsh Road.", x: 2.5, y: 1.5 });
      put(g, 2, 1);
      expect(step(g).x).toBe(10.5);
    }
  });

  it("does not ask for a block that no push brings to the plate", () => {
    const g = puzzle([PLATE, ob("block", "push_block", 12, 1), DOOR, PRIZE]);
    expect(step(g)).toEqual({ text: "Stand on the pressure plate on the Marsh Road.", x: 2.5, y: 1.5 });
  });

  it("gives each of two plates its own block", () => {
    const two = [PLATE, BLOCK, ob("plate2", "pressure_plate", 2, 5, { flag: "other" }), ob("block2", "push_block", 5, 5), ob("door", "door", 7, 3, { gate: { kind: "flag", ref: "other", n: 1 } }), PRIZE];
    expect(step(puzzle(two))).toMatchObject({ x: 5.5, y: 5.5 });
  });

  it("uses the block's own name", () => {
    const g = puzzle([PLATE, { ...BLOCK, ref: "shelf", objectType: undefined }, DOOR, PRIZE], SIM_PLATE_BLOCK, (s) => s.objects.push({ ...s.objects[0]!, id: "shelf", type: "push_block", name: "Heavy Bookcase", flag: "", item: "", text: "" }));
    expect(step(g).text).toBe("Push the Heavy Bookcase west onto the pressure plate on the Marsh Road.");
  });
});
