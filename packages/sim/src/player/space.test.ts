/**
 * #139: the top-view player walked into the person they talked to and the two figures merged for the whole
 * conversation. With TOP.npcSpace (regional, off by default) or TOP.npcSpaceOpen (open worlds) the player
 * steps back to that distance while the conversation is open, never into a wall, and walking is untouched.
 */
import { afterEach, describe, expect, it } from "vitest";
import { SIM_TALK_SPACE, Tile, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import { Game } from "../game";
import { startDialogue } from "../logic/dialogue";
import { hazardCheck } from "./common";
import { overlapsTile } from "../world/collide";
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
  it("#139, simulation version 3: a regional game steps back as open worlds do; a stored one stays as it was", () => {
    for (const sim of [undefined, 2, SIM_TALK_SPACE]) {
      const { g, npc } = regional();
      if (sim !== undefined) g.spec.meta.sim = sim;
      talkAt(g, npc, 0.2);
      if (sim === SIM_TALK_SPACE) expect(dist(g, npc)).toBeGreaterThan(TOP.npcSpaceOpen - 0.01);
      else expect(dist(g, npc)).toBeCloseTo(0.2, 5);
    }
  });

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
      const col = 9;
      for (let y = 1; y < 10; y++) g.grid.set(col, y, tile);
      const p = g.player;
      // Safe ground right beside it (a hazard counts by the body's overlap, a pit and water by the middle), with
      // the person just east, so the step back points into the unsafe column.
      p.x = tile === Tile.Hazard ? col + 1 + p.w / 2 - 0.1 : col + 1.05;
      p.y = 5.5;
      npc.x = p.x + 0.4;
      npc.y = p.y;
      startDialogue(g, g.spec.npcs.find((n) => n.id === npc.ref)!.dialogue, npc.ref);
      run(g, 60);
      expect(g.grid.atf(p.x, p.y)).toBe(Tile.Empty);
      expect(overlapsTile(g.grid, p, Tile.Hazard, 0.15)).toBe(false);
    });
  }

  it("switched on: the body never ends over a hazard's edge, so the hazard check after the talk does nothing", () => {
    // The reader's case: the middle stays on safe floor while the body would be eased over the hazard beside it,
    // and hazardCheck (which judges the body's overlap) would then hurt the player and put them back.
    T.npcSpace = 0.95;
    const { g, npc } = regional();
    const col = 9;
    for (let y = 1; y < 10; y++) g.grid.set(col, y, Tile.Hazard);
    const p = g.player;
    // A safe spot right beside the hazard: the body reaches 0.1 into its column, inside the margin.
    p.x = col + 1 + p.w / 2 - 0.1;
    p.y = 5.5;
    npc.x = p.x + 0.6;
    npc.y = p.y;
    hazardCheck(g);
    const hp = g.state.player.hp;
    const x0 = p.x;
    startDialogue(g, g.spec.npcs.find((n) => n.id === npc.ref)!.dialogue, npc.ref);
    run(g, 60);
    const eased = p.x;
    expect(eased).toBeLessThanOrEqual(x0);
    hazardCheck(g);
    expect(g.state.player.hp).toBe(hp);
    expect(p.x).toBe(eased);
    expect(p.alive).toBe(true);
  });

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
