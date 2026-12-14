/**
 * Mission foes obey the open-world fairness floor (issue #75): a stage's `spawn_enemy` never puts a
 * hostile within OPEN_FAIR.minSpawnDistance of the player or inside what they see, even when the stage
 * names the place the player stands at (a giver's door). They appear at a reachable spot as near that
 * place as the floor allows, the same spot on every run; a place far from the player keeps them by it.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OPEN_FAIR, Tile } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { startQuest } from "../../logic/quests";
import { run } from "../../testing";
import { hostileClear } from "../core";
import { live, openGame, openSpec, place, quest } from "../core/test-helpers";
import { setMissionDeps } from "./deps";
import { landmarkPoint } from "./places";

let restore: (() => void) | null = null;
beforeEach(() => {
  restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false });
});
afterEach(() => restore?.());

const bounty = (at: string) => ({
  id: "bounty", title: "Bounty", desc: "Defeat the shooters.", main: true,
  stages: [{ text: "Defeat 3 Nightjar Shooters", objective: { type: "defeat", ref: "nightjar_shooter", n: 3 }, begin: [{ do: "spawn_enemy", ref: "nightjar_shooter", n: 3, at }] }],
  mission: { kind: "activity", at, reward: 1 },
});

function game(at: string): Game {
  return openGame(openSpec("open_saltmarrow", true, (s) => {
    s.quests = [quest(bounty(at))];
  }));
}

const foes = (g: Game) => live(g).filter((e) => e.kind === "enemy" && e.ai.owMission === "bounty" && e.alive && !e.gone);
const dist = (e: { x: number; y: number }, p: { x: number; y: number }) => Math.hypot(e.x - p.x, e.y - p.y);

/** Accept the mission standing at the place its foes are sent to. */
function acceptAt(at: string): { g: Game; spawned: Entity[] } {
  const g = game(at);
  const pt = landmarkPoint(g, at)!;
  place(g, pt.x, pt.y);
  run(g, 2);
  startQuest(g, "bounty");
  return { g, spawned: foes(g) };
}

describe("mission foes and the open-world fairness floor (#75)", () => {
  it("never appear within sight of the player, even when the stage names where the player stands", () => {
    const { g, spawned } = acceptAt("pier_four");
    expect(spawned).toHaveLength(3);
    for (const e of spawned) {
      const d = dist(e, g.player);
      expect(d).toBeGreaterThanOrEqual(OPEN_FAIR.minSpawnDistance);
      expect(d).toBeGreaterThan(hostileClear(g));
      expect(g.grid.atf(e.x, e.y)).toBe(Tile.Empty);
    }
    // Near the place all the same: just past what the player sees.
    const pt = landmarkPoint(g, "pier_four")!;
    for (const e of spawned) expect(dist(e, pt)).toBeLessThan(hostileClear(g) + OPEN_FAIR.missionSpawnReach);
    // Not stacked on one tile.
    expect(new Set(spawned.map((e) => `${Math.floor(e.x)},${Math.floor(e.y)}`)).size).toBe(3);
  });

  it("are placed the same way on every run", () => {
    const a = acceptAt("pier_four").spawned.map((e) => [e.x, e.y]);
    const b = acceptAt("pier_four").spawned.map((e) => [e.x, e.y]);
    expect(a).toEqual(b);
  });

  it("stand by the place when it is far from the player", () => {
    const g = game("pier_four");
    const pt = landmarkPoint(g, "pier_four")!;
    const far = landmarkPoint(g, "glass_plaza")!;
    expect(dist(pt, far)).toBeGreaterThan(hostileClear(g) + 10);
    place(g, far.x, far.y);
    run(g, 2);
    startQuest(g, "bounty");
    const spawned = foes(g);
    expect(spawned).toHaveLength(3);
    for (const e of spawned) expect(dist(e, pt)).toBeLessThan(4);
  });
});
