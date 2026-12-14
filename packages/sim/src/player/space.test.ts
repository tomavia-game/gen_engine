/**
 * #139: the top-view player walked into the person they talked to and the two figures merged for the whole
 * conversation. With TOP.npcSpace (regional, off by default) or TOP.npcSpaceOpen (open worlds) the player
 * steps back to that distance while the conversation is open, never into a wall, and walking is untouched.
 */
import { afterEach, describe, expect, it } from "vitest";
import { Tile, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import { Game } from "../game";
import { startDialogue } from "../logic/dialogue";
import { spawnNpc } from "../spawn";
import { bareSpec } from "../test-utils";
import { asciiWorld, run } from "../testing";
import { city, onRoad, ROAD_Y } from "../open/crime/test-helpers";

const T = TOP as { npcSpace: number };
const OFF = TOP.npcSpace;
afterEach(() => {
  T.npcSpace = OFF;
});

const ROOM = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #..P......S..................#
  #............................#
  #............................#
  #............................#
  #............................#
  ##############################`;

function regional(): { g: Game; npc: Entity } {
  const spec = bareSpec("top");
  const world = asciiWorld({ id: "lowmarsh", view: "top", map: ROOM, legend: { S: { spawn: { kind: "npc", ref: "hermit_sedge" } } } });
  const g = new Game({ spec, world, seed: 1, autostart: true });
  run(g, 1);
  const npc = (g.state.entities as Entity[]).find((e) => e.kind === "npc")!;
  return { g, npc };
}

const dist = (g: Game, e: Entity) => Math.hypot(g.player.x - e.x, g.player.y - e.y);

/** Stand `gap` tiles west of the NPC, open their conversation and wait a second without pressing anything. */
function talkAt(g: Game, npc: Entity, gap: number): void {
  g.player.x = npc.x - gap;
  g.player.y = npc.y;
  startDialogue(g, g.spec.npcs.find((n) => n.id === npc.ref)!.dialogue, npc.ref);
  expect(g.state.mode).toBe("dialogue");
  run(g, 60);
}

describe("regional top view", () => {
  it("off by default: the player stays where they stood, inside the NPC, as before", () => {
    expect(TOP.npcSpace).toBe(0);
    const { g, npc } = regional();
    talkAt(g, npc, 0.2);
    expect(dist(g, npc)).toBeCloseTo(0.2, 6);
  });

  it("switched on: the player steps back to the distance while they talk", () => {
    T.npcSpace = 0.95;
    const { g, npc } = regional();
    talkAt(g, npc, 0.2);
    expect(dist(g, npc)).toBeGreaterThan(0.95 - 0.01);
    expect(g.player.x).toBeLessThan(npc.x);
  });

  it("switched on: never into a wall", () => {
    T.npcSpace = 0.95;
    const { g, npc } = regional();
    npc.x = 2.3;
    npc.y = 5.5;
    talkAt(g, npc, 0.4);
    expect(g.player.x).toBeGreaterThanOrEqual(1 + g.player.w / 2 - 1e-6);
  });

  for (const [name, tile] of [["water", Tile.Water], ["a pit", Tile.Pit], ["a hazard", Tile.Hazard]] as const) {
    it(`switched on: never onto ${name} (the player stays on the ground they stood on)`, () => {
      T.npcSpace = 0.95;
      const { g, npc } = regional();
      // The column just west of where the player stands is unsafe; the step back from the NPC points into it.
      const col = Math.floor(npc.x - 0.4) - 1;
      for (let y = 1; y < 10; y++) g.grid.set(col, y, tile);
      talkAt(g, npc, 0.4);
      expect(g.grid.atf(g.player.x, g.player.y)).toBe(Tile.Empty);
      expect(g.player.x).toBeGreaterThanOrEqual(col + 1);
    });
  }

  it("switched on: walking is untouched (the player still walks straight through the NPC's spot)", () => {
    T.npcSpace = 0.95;
    const { g, npc } = regional();
    run(g, 120, { moveX: 1 });
    expect(g.player.x).toBeGreaterThan(npc.x + 2);
  });
});

describe("open world (on)", () => {
  it("talking to a giver the player walked into steps them back a pace", () => {
    const g = city();
    onRoad(g, 120.5);
    run(g, 1);
    const def = g.spec.npcs.find((n) => n.dialogue)!;
    const npc = spawnNpc(g, def.id, 126.5, ROAD_Y)!;
    talkAt(g, npc, 0.3);
    expect(dist(g, npc)).toBeGreaterThan(TOP.npcSpaceOpen - 0.01);
  });
});
