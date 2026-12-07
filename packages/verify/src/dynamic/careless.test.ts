import { describe, expect, it } from "vitest";
import type { Spawn } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { syntheticSpec } from "@gen/worldgen/synthetic";
import { bareSpec, world } from "@gen/sim/test-utils";
import { CARELESS, carelessPushes } from "./careless";

const obj = (uid: string, type: string, x: number, y: number): Spawn => ({ uid, kind: "object", ref: type, objectType: type, x, y });

describe("careless pushes (#2)", () => {
  it("generated dungeon plate puzzles survive seeded random pushes: a cornered block goes back to its start", () => {
    let blocks = 0;
    let moved = 0;
    let resets = 0;
    for (const seed of [3, 5, 8, 11, 14]) {
      const spec = syntheticSpec({ layout: "top_dungeon", seed, beats: ["intro", "puzzle", "combat_room", "puzzle", "treasure", "puzzle"] });
      const r = carelessPushes(spec, buildWorld(spec, seed), seed);
      expect(r.issues, `seed ${seed}: ${r.issues.map((i) => i.message).join("\n")}`).toEqual([]);
      blocks += r.blocks;
      moved += r.moved;
      resets += r.resets;
    }
    expect(blocks).toBeGreaterThan(0);
    // The fuzz really pushes blocks about.
    expect(moved).toBeGreaterThan(blocks);
    // Some of those pushes cornered a block, and the sim sent it back.
    expect(resets).toBeGreaterThan(0);
  });

  it("reports a block that no push can bring onto its plate", () => {
    // A block boxed into a dead end, the plate across the room.
    const map = `
  ##########
  #........#
  #........#
  #...P....#
  #......###
  ##.....#.#
  ##########`;
    const spec = bareSpec("top");
    const w = world({ map, spawns: [obj("pl", "pressure_plate", 2.5, 1.5), obj("b", "push_block", 8.5, 5.5)] }, "top");
    const r = carelessPushes(spec, w, 1, { ...CARELESS, pushes: 4 });
    expect(r.blocks).toBe(1);
    expect(r.issues.map((i) => i.code)).toEqual(["playtest.push_stuck"]);
    expect(r.issues[0]!.message).toMatch(/careless pushes/);
  });

  it("does nothing for side-view games", () => {
    expect(carelessPushes(bareSpec("side"), world({ map: "\n  ###\n  #P#\n  ###" }, "side"), 1).blocks).toBe(0);
  });
});
