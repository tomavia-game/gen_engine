/**
 * #28: a fall in a regional game sends the player back to where they came into the area (or a
 * campfire touched since), not to a campfire areas back; a boss arena keeps the checkpoint
 * outside it.
 */
import { describe, expect, it } from "vitest";
import type { Room } from "@gen/spec";
import { hurtPlayer } from "./combat/damage";
import { asciiWorld, run } from "./testing";
import { bareSpec, game } from "./test-utils";

const ROOM_TOP = `
  ##############################
  #............................#
  #............................#
  #...P........................#
  #............................#
  #............................#
  ##############################`;

const areas = (roadRooms: Room[] = []) => asciiWorld({
  start: "lowmarsh",
  areas: {
    lowmarsh: { view: "top", map: ROOM_TOP, exits: [{ id: "e", rect: { x: 20, y: 1, w: 2, h: 5 }, toArea: "marsh_road", toAnchor: "arrive" }] },
    marsh_road: { view: "top", map: ROOM_TOP, rooms: roadRooms, anchors: { arrive: { x: 3, y: 3.5 } } },
  },
});

function dieOnTheRoad(roadRooms?: Room[]) {
  const g = game(bareSpec("top"), areas(roadRooms));
  for (let i = 0; i < 400 && g.state.areaId !== "marsh_road"; i++) run(g, 1, { moveX: 1 });
  expect(g.state.areaId).toBe("marsh_road");
  run(g, 40, { moveX: 1 });
  g.player.invulnT = 0;
  hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0 });
  expect(g.state.mode).toBe("dead");
  run(g, 10);
  run(g, 1, { ui: { type: "respawn" } });
  expect(g.state.mode).toBe("playing");
  return g;
}

describe("respawn after a fall (#28)", () => {
  it("comes back in the area of death, at the way in", () => {
    const g = dieOnTheRoad();
    expect(g.state.areaId).toBe("marsh_road");
    expect(g.player.x).toBeLessThan(6);
    expect(g.player.y).toBeCloseTo(3.5, 1);
  });

  it("a boss arena keeps the checkpoint from before it", () => {
    const arena: Room = { id: "arena", rect: { x: 0, y: 0, w: 30, h: 7 }, beat: "boss", lock: false, seal: false };
    const g = dieOnTheRoad([arena]);
    expect(g.state.areaId).toBe("lowmarsh");
  });
});
