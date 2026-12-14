/**
 * #125 (Straw Sentinel): the boss shared the wave arena; each time the player fell it went back to full health
 * and played its intro again while the waves ran on, so it had to be beaten in one life. A boss whose area is
 * still running its waves keeps the damage done across a fall; a boss fought on its own still resets for a
 * clean retry, as before.
 */
import { describe, expect, it } from "vitest";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { damage } from "../combat/damage";
import { playerDie, respawn } from "../modes";
import { bareSpec, game, OPEN_TOP } from "../test-utils";
import { asciiWorld, run } from "../testing";
import { spawnBoss } from "./machine";

function arena(waves: boolean): { g: Game; boss: Entity } {
  const spec = bareSpec("top", (s) => {
    const r = s.regions.find((x) => x.id === "marsh_road")!;
    if (waves) r.waves = { count: 8, seconds: 30 };
    r.enemies = [{ enemy: "mill_rat", weight: 1 }];
  });
  const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, legend: {} }));
  run(g, 60);
  const boss = spawnBoss(g, "the_unread", g.player.x + 3, g.player.y)!;
  run(g, 120);
  return { g, boss };
}

function fall(g: Game, boss: Entity): number {
  damage(g, boss, boss.maxHp * 0.3, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
  run(g, 5);
  const hp = boss.hp;
  expect(hp).toBeLessThan(boss.maxHp);
  playerDie(g);
  respawn(g);
  run(g, 5);
  return hp;
}

describe("a fall in a boss fight", () => {
  it("in an arena whose waves run on: the boss keeps its damage and the waves keep their count", () => {
    const { g, boss } = arena(true);
    expect(g.d.wave).not.toBeNull();
    const n = g.d.wave!.n;
    const hp = fall(g, boss);
    expect(boss.alive).toBe(true);
    expect(boss.hp).toBe(hp);
    expect(g.d.wave?.n ?? 0).toBeGreaterThanOrEqual(n);
  });

  it("fought on its own: the boss resets to full health for a clean retry, as before", () => {
    const { g, boss } = arena(false);
    expect(g.d.wave).toBeNull();
    fall(g, boss);
    expect(boss.hp).toBe(boss.maxHp);
  });
});
