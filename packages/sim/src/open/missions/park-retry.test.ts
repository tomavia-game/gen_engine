/**
 * Review m6: a retry puts the player, at the wheel, back where the stage began (stages.ts `retryStage`). A stage
 * begun on a giver's doorway put the vehicle back on the doorway, which took the player indoors and left the vehicle
 * blocking the way in; `parkAt` sets it on the kerb nearby, clear of every door. Elsewhere it goes back exactly.
 */
import { describe, expect, it } from "vitest";
import type { Game } from "../../game";
import { run } from "../../testing";
import { openGame, openSpec, place, quest } from "../core/test-helpers";
import { enterVehicle, playerVehicle, spawnVehicle, statsOf } from "../vehicles";
import { doorPoints } from "./park";
import { landmarkPoint } from "./places";

const job = quest({
  id: "m", title: "Hot Run", desc: "Drive to the gazebo in time.", main: true,
  stages: [{ text: "x", objective: { type: "drive", to: "palm_gazebo" }, timer: 3, fail: [{ kind: "time_out" }] }],
  mission: { kind: "story", giver: "dix_halloran", reward: 1 },
});

function game(): Game {
  const g = openGame(openSpec("open_saltmarrow", true, (s) => (s.quests = [job])), { camps: 0 });
  g.inject({ noTutorial: true });
  run(g, 2);
  return g;
}

/** In a car at (x, y), the stage begun there, failed and retried. */
function retryFrom(g: Game, x: number, y: number) {
  place(g, x + 3, y + 3);
  const v = spawnVehicle(g, "sedan", x, y)!;
  v.x = x;
  v.y = y;
  place(g, x + 1.5, y);
  expect(enterVehicle(g, v, true)).toBe(true);
  g.inject({ quests: { m: 0 } });
  run(g, 1);
  g.inject({ failQuest: "m" });
  run(g, 1);
  expect(g.state.mode).toBe("failed");
  // Driven off a little way before the retry.
  v.x = x + 20;
  g.player.x = v.x;
  run(g, 1, { ui: { type: "retry" } });
  run(g, 3);
  return v;
}

describe("a retry with the player at the wheel", () => {
  it("begun on a doorway: the vehicle is set on the kerb clear of every door and the player stays outside at its wheel", () => {
    const g = game();
    const door = landmarkPoint(g, "dix_armory")!;
    const v = retryFrom(g, door.x, door.y);
    expect(g.state.mode).toBe("playing");
    expect(g.area.open).toBeTruthy();
    expect(playerVehicle(g)?.id).toBe(v.id);
    const half = statsOf(g, v)!.size / 2;
    for (const d of doorPoints(g)) {
      const on = Math.abs(d.x - v.x) < half + d.r && Math.abs(d.y - v.y) < half + d.r;
      expect(on, `on the door at ${d.x},${d.y}`).toBe(false);
    }
    expect(Math.hypot(v.x - door.x, v.y - door.y)).toBeLessThan(12);
  });

  it("begun away from any door: the vehicle goes back exactly where the stage began", () => {
    const g = game();
    const gz = landmarkPoint(g, "glass_plaza")!;
    // A road spot well clear of doors near the plaza.
    let at = { x: gz.x, y: gz.y };
    const doors = doorPoints(g);
    for (let dx = 0; dx < 40; dx += 2) {
      const c = { x: gz.x + dx, y: gz.y + 6 };
      if (doors.every((d) => Math.hypot(d.x - c.x, d.y - c.y) > 8)) { at = c; break; }
    }
    const v = retryFrom(g, at.x, at.y);
    expect(g.state.mode).toBe("playing");
    expect(playerVehicle(g)?.id).toBe(v.id);
    expect(Math.hypot(v.x - at.x, v.y - at.y)).toBeLessThan(0.5);
  });
});
