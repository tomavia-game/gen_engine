/**
 * #221: a cleared room is a `room_cleared` signal, once per room in a game, only for regional games played at
 * SIM_ROOM_CLEARED or later. A stored game (no meta.sim, or an older one) plays exactly as before.
 */
import { describe, expect, it } from "vitest";
import { Button, SIM_ROOM_CLEARED, type GameSpec } from "@gen/spec";
import type { Entity } from "./entity";
import { spawnEnemy } from "./spawn";
import { run, until } from "./testing";
import { bareSpec, game, world } from "./test-utils";

const MAP = `
  ##############################
  #.......#....................#
  #...P...D..........c.........#
  #.......#....................#
  ##############################`;

function play(sim: number | undefined) {
  const spec: GameSpec = bareSpec("top");
  if (sim !== undefined) spec.meta.sim = sim;
  spec.rules.push({ id: "count_rooms", on: "room_cleared" as never, ref: "", n: 0, if: [], once: false, do: [{ do: "add_var", ref: "cleared", n: 1, at: "", text: "" }] });
  const g = game(spec, world({
    map: MAP,
    legend: { c: { spawn: { kind: "enemy", ref: "mill_rat" } }, D: { spawn: { kind: "object", ref: "door", objectType: "door" } } },
    rooms: [
      { id: "r1", rect: { x: 0, y: 0, w: 8, h: 5 }, beat: "intro", lock: false, seal: false },
      { id: "r2", rect: { x: 9, y: 0, w: 21, h: 5 }, beat: "combat_room", lock: true, seal: true },
    ],
  }, "top"));
  g.d.pl.godMode = true;
  run(g, 3);
  until(g, () => g.player.x > 6.8, 120, { moveX: 1 });
  run(g, 1, { buttons: Button.Interact });
  run(g, 2);
  run(g, 80, { moveX: 1 });
  expect(g.d.sealed).toContain("r2");
  const clear = () => {
    for (const e of g.state.entities as Entity[]) if (e.kind === "enemy") e.hp = 0, g.remove(e);
    run(g, 3);
    expect(g.d.sealed).not.toContain("r2");
  };
  clear();
  const first = g.state.vars["cleared"] ?? 0;
  // The room's foes come back and it shuts again: a second clear is not a second signal.
  spawnEnemy(g, "mill_rat", 22, 2.5, false);
  run(g, 8);
  const resealed = g.d.sealed.includes("r2");
  clear();
  return { first, after: g.state.vars["cleared"] ?? 0, resealed };
}

describe("room_cleared (#221)", () => {
  it(`is signalled when a sealed room is cleared at meta.sim ${SIM_ROOM_CLEARED}, once per room`, () => {
    const r = play(SIM_ROOM_CLEARED);
    expect(r.first).toBe(1);
    expect(r.resealed).toBe(true);
    expect(r.after).toBe(1);
  });

  it("is not signalled for a stored game (no meta.sim) or one at an older version", () => {
    expect(play(undefined)).toMatchObject({ first: 0, after: 0 });
    expect(play(SIM_ROOM_CLEARED - 1)).toMatchObject({ first: 0, after: 0 });
  });
});
