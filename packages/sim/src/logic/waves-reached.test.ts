/**
 * A survive stage is met once every wave the player can have reached has run: waves only in an
 * area never entered do not hold it (the stored twin-stick game: "Survive 5" at a bench of 4, the
 * greenhouse door opening only when the stage is done). Waves in an area entered and not finished
 * still count. Compile caps a stage at its own region's waves (compile/waves.ts), so the two agree.
 */
import { describe, expect, it } from "vitest";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { kill } from "../combat/damage";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP } from "../test-utils";

function setup(n: number): Game {
  const spec = bareSpec("top", (s) => {
    for (const [id, count] of [["marsh_road", 2], ["lowmarsh", 9]] as const) {
      const r = s.regions.find((x) => x.id === id)!;
      r.waves = { count, seconds: 30 };
      r.enemies = [{ enemy: "marsh_slime", weight: 1 }];
    }
    s.quests = [{ id: "q", title: "Q", desc: "", main: true, auto: true, rewards: [], next: "", stages: [
      { text: "Survive the waves", objective: { type: "survive", ref: "", to: "", n }, then: [] },
      { text: "Reach the Low Marsh", objective: { type: "reach", ref: "lowmarsh", to: "", n: 1 }, then: [] },
    ] }];
  });
  const w = asciiWorld({ areas: {
    marsh_road: { view: "top", id: "marsh_road", region: "marsh_road", map: OPEN_TOP, legend: {} },
    lowmarsh: { view: "top", id: "lowmarsh", region: "lowmarsh", map: OPEN_TOP, legend: {} },
  }, start: "marsh_road" } as never);
  const g = game(spec, w);
  g.d.pl.godMode = true;
  return g;
}
const q = (g: Game) => g.d.quests.find((x) => x.id === "q")!;
const clearWaves = (g: Game, waves: number) => {
  for (let i = 0; i < waves; i++) {
    run(g, 240);
    for (const e of (g.state.entities as Entity[]).filter((x) => x.kind === "enemy" && x.alive)) kill(g, e, g.player.id);
  }
  run(g, 60);
};

describe("survive: waves the player has reached", () => {
  it("a stage asking for 9 passes once the two waves here have run, when the other wave region was never entered", () => {
    const g = setup(9);
    clearWaves(g, 2);
    expect(g.d.wavesCleared).toBe(2);
    expect(q(g).stage).toBe(1);
  });

  it("an entered area with waves still to come holds the stage", () => {
    const g = setup(9);
    g.d.areas.lowmarsh = { ...(g.d.areas.marsh_road ?? {}), visited: true, objs: {}, gone: [] } as never;
    clearWaves(g, 2);
    expect(q(g).stage).toBe(0);
  });

  it("the stage at its own region's count (compile's cap) passes on the same two waves", () => {
    const g = setup(2);
    clearWaves(g, 2);
    expect(q(g).stage).toBe(1);
  });
});
