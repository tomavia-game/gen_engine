import { describe, expect, it } from "vitest";
import { SIM_BOSS_ROOM, SIM_VERSION } from "@gen/spec";
import type { Entity } from "../entity";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";

const TWO_FLOORS = `  ########################
  #......................#
  #......................#
  #......................#
  #.....#.........#......#
  #.....#.........#......#
  #..........B...........#
  ########################
  #......................#
  #......................#
  #......................#
  #..........P...........#
  ########################`;

function below(sim: number | undefined) {
  const spec = bareSpec("side", (s) => {
    s.bosses[0]!.movement = "stationary";
    s.bosses[0]!.flying = false;
    s.player.primary = "";
    s.player.secondary = "";
    if (sim === undefined) delete s.meta.sim;
    else s.meta.sim = sim;
  });
  const g = game(spec, world({
    map: TWO_FLOORS,
    legend: { B: { spawn: { kind: "boss", ref: spec.bosses[0]!.id } } },
    rooms: [{ id: "arena", rect: { x: 7, y: 1, w: 9, h: 6 }, beat: "boss", lock: true, seal: false }],
  }, "side"), 1);
  g.d.pl.godMode = true;
  const boss = (g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
  return { g, boss };
}

describe("a side-view boss with a room of its own", () => {
  it("before SIM_BOSS_ROOM it wakes through the floor and holds the player below it, as every stored game plays", () => {
    for (const sim of [undefined, SIM_BOSS_ROOM - 1]) {
      const { g, boss } = below(sim);
      run(g, 400, { moveX: 1 });
      expect(boss.boss!.st).not.toBe("dormant");
      expect(g.player.x).toBeLessThan(16);
    }
  });

  it("sleeps while the player walks past on the floor below, and wakes when they come into its room", () => {
    expect(SIM_VERSION).toBeGreaterThanOrEqual(SIM_BOSS_ROOM);
    const { g, boss } = below(SIM_BOSS_ROOM);
    run(g, 400, { moveX: 1 });
    expect(boss.boss!.st).toBe("dormant");
    expect(g.state.boss).toBeNull();
    expect(g.player.x).toBeGreaterThan(20);
    g.player.x = 14;
    g.player.y = 7;
    run(g, 5);
    expect(boss.boss!.st).not.toBe("dormant");
    expect(g.state.boss?.ref).toBe(boss.ref);
  });
});
