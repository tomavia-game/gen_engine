import { describe, expect, it } from "vitest";
import { Tile, type Area, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "../build";
import { syntheticSpec } from "../synthetic";
import { objectType, settlePushBlocks, unsolvedPushBlocks } from "./push";

/** A 12 x 8 room: walls round the edge, floor inside. */
function room(spawns: Area["spawns"]): Area {
  const w = 12;
  const h = 8;
  const tiles = Array.from({ length: w * h }, (_, i) => (i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1) ? Tile.Solid : Tile.Empty));
  return {
    id: "r", regionId: "r", view: "top", layout: "top_dungeon", w, h, tiles, mat: tiles.map(() => 0), materials: [], rooms: [], spawns, decor: [],
    anchors: { start: { x: 2.5, y: 6.5 } }, exits: [], biome: "crypt", palette: "", lighting: "", weather: "", backdrop: [], route: [],
  } as unknown as Area;
}
const spec = { objects: [] } as unknown as GameSpec;

describe("push-block placement (#2)", () => {
  it("moves a block that sits against a wall, away from the plate's line, to a cell it can be pushed from", () => {
    // Block hugging the east wall, plate in the west half: it can slide along the wall but never leave it.
    const a = room([
      { uid: "p", kind: "object", ref: "pressure_plate", objectType: "pressure_plate", x: 3.5, y: 2.5 },
      { uid: "b", kind: "object", ref: "push_block", objectType: "push_block", x: 10.5, y: 4.5 },
    ]);
    expect(unsolvedPushBlocks(a, spec)).toEqual(["b"]);
    expect(settlePushBlocks(a, spec)).toEqual(["b"]);
    expect(unsolvedPushBlocks(a, spec)).toEqual([]);
    const b = a.spawns.find((s) => s.uid === "b")!;
    expect(Math.floor(b.x)).toBeLessThan(10);
  });

  it("leaves a block that can already reach a plate where it is", () => {
    const a = room([
      { uid: "p", kind: "object", ref: "pressure_plate", objectType: "pressure_plate", x: 3.5, y: 2.5 },
      { uid: "b", kind: "object", ref: "push_block", objectType: "push_block", x: 6.5, y: 4.5 },
    ]);
    expect(settlePushBlocks(a, spec)).toEqual([]);
    expect(a.spawns.find((s) => s.uid === "b")!.x).toBe(6.5);
  });

  it("every generated dungeon plate puzzle can be solved from where its block starts", () => {
    let blocks = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = syntheticSpec({ layout: "top_dungeon", seed, beats: ["intro", "puzzle", "combat_room", "puzzle", "treasure", "puzzle"] });
      const world = buildWorld(s, seed);
      for (const a of Object.values(world.areas)) {
        blocks += a.spawns.filter((x) => objectType(s, x) === "push_block").length;
        expect(unsolvedPushBlocks(a, s), `seed ${seed} area ${a.id}`).toEqual([]);
      }
    }
    expect(blocks).toBeGreaterThan(5);
  });

  it("leaves the reference worlds' blocks alone when they are already solvable", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      const world = buildWorld(s);
      for (const a of Object.values(world.areas)) expect(unsolvedPushBlocks(a, s), `${name} ${a.id}`).toEqual([]);
    }
  });
});
