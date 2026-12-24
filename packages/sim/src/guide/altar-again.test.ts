import { describe, expect, it } from "vitest";
import { SIM_ALTAR_AGAIN, type Spawn } from "@gen/spec";
import { Game } from "../game";
import { OBJECT_IMPLS } from "../objects";
import { asciiWorld, run } from "../testing";
import { bareSpec } from "../test-utils";
import { runActions } from "../logic";
import { giveItem } from "../logic/items";

const MAP = `
  ##############
  #............#
  #..P.........#
  #............#
  ##############`;
const DOCK: Spawn = { uid: "dock", kind: "object", ref: "dock", x: 9.5, y: 2.5, objectType: "altar", props: { flag: "docked" } };

function twoDeliveries(sim: number): Game {
  const spec = bareSpec("top", (s) => {
    s.meta.sim = sim;
    s.items.push({ id: "part", name: "Raft Part", kind: "quest", look: { tags: "part" }, desc: "", ref: "", n: 0 });
    s.objects = [{ id: "dock", type: "altar", name: "Raft Dock", look: { tags: "dock" }, region: "marsh_road", at: "", item: "", flag: "docked", text: "", hidden: false }] as typeof s.objects;
    const bring = (n: number) => ({ text: `Bring ${n}`, objective: { type: "deliver" as const, ref: "part", to: "dock", n }, then: [] });
    s.quests = [
      { id: "first", title: "First", desc: "", main: false, auto: true, stages: [bring(1)], rewards: [], next: "" },
      { id: "main", title: "Main", desc: "", main: true, auto: false, stages: [bring(3)], rewards: [], next: "" },
    ];
  });
  const g = new Game({ spec, world: asciiWorld({ id: "marsh_road", region: "marsh_road", view: "top", map: MAP, spawns: [DOCK] }), seed: 1, autostart: true });
  run(g, 1);
  giveItem(g, "part", 1);
  const dock = g.state.entities.find((e) => e.ref === "dock")! as never;
  OBJECT_IMPLS.altar!.use!(g, dock);
  run(g, 1);
  expect((dock as { obj: { used?: boolean } }).obj.used).toBe(true);
  runActions(g, [{ do: "start_quest", ref: "main", n: 0, at: "", text: "" }]);
  giveItem(g, "part", 3);
  run(g, 1);
  return g;
}

describe("an altar used once still takes a later delivery, and the guide says so (#346)", () => {
  it("points at the altar for the second quest's delivery", () => {
    const g = twoDeliveries(SIM_ALTAR_AGAIN);
    expect(g.state.quests.map((q) => q.state)).toEqual(["done", "active"]);
    expect(g.state.guide?.target).toMatchObject({ x: 9.5 });
    expect(g.state.guide?.instruction).toMatch(/Raft Dock/);
  });
  it("a game proved under an older version keeps the guide it was proved with", () => {
    expect(twoDeliveries(SIM_ALTAR_AGAIN - 1).state.guide?.target ?? null).toBeNull();
  });
});
