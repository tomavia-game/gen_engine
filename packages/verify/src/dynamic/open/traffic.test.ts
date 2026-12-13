/**
 * Traffic keeps moving on a generated city (issue: ambient cars stalled for minutes and filled the
 * traffic cap, so streets looked parked). The player stands still in the busiest district of the city
 * reference game for five minutes; after the first minute at least half of the ambient cars around them
 * are moving at any time on average, and no car stays blocked beyond AMBIENT.giveUp (checked every tick).
 */
import { describe, expect, it } from "vitest";
import { AMBIENT, NO_INPUT, districtAt, parseSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { Game } from "@gen/sim/game";
import type { Entity } from "@gen/sim/entity";
import { missionPlan } from "../../open/plan";
import { playMission, trafficIssues, TRAFFIC_MIN_SAMPLES } from "./playtest";

function soak(seed: number) {
  const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
  const world = buildWorld(spec, seed);
  const g = new Game({ spec, world, seed, autostart: true });
  g.inject({ godMode: true });
  const a = world.areas.open!;
  const busiest = a.open!.districts.slice().sort((x, y) => y.traffic - x.traffic)[0]!;
  expect(busiest.traffic).toBeGreaterThanOrEqual(2);
  const node = a.open!.roads.nodes.find((p) => districtAt(a, p.x, p.y) === busiest.regionId)!;
  g.player.x = node.x + 0.5;
  g.player.y = node.y + 0.5;
  let cars = 0;
  let moving = 0;
  let maxBlock = 0;
  const traffic = () => (g.state.entities as Entity[]).filter((e) => e.kind === "vehicle" && e.ai.amb === "traffic" && !e.gone);
  for (let s = 0; s < 300; s++) {
    for (let i = 0; i < 60; i++) {
      g.step(NO_INPUT);
      // Every tick, not once a second: no ambient car is ever blocked longer than AMBIENT.giveUp (issue #31).
      for (const v of traffic()) maxBlock = Math.max(maxBlock, v.ai.blockT ?? 0);
    }
    g.drainEvents();
    const amb = traffic();
    if (s < 60) continue;
    cars += amb.length;
    moving += amb.filter((v) => Math.hypot(v.vx, v.vy) > 0.5).length;
  }
  return { share: moving / Math.max(1, cars), cars: cars / 240, maxBlock };
}

describe("ambient traffic on a generated city", () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed}: after five minutes standing still, most cars are driving`, () => {
      const r = soak(seed);
      expect(r.cars, "cars around the player").toBeGreaterThan(4);
      expect(r.share, JSON.stringify(r)).toBeGreaterThanOrEqual(0.5);
      expect(r.maxBlock).toBeLessThanOrEqual(AMBIENT.giveUp + 0.1);
    }, 60_000);
  }
});

describe("traffic in the open-world playtest report (issue #31)", () => {
  it("a mission run counts the driven cars near the player once a second, and most were moving", () => {
    const spec = parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
    const m = missionPlan(spec).missions.find((x) => x.quest === "m2_hot_cargo")!;
    const { run } = playMission(spec, buildWorld(spec, 1), 1, m);
    expect(run.outcome).toBe("done");
    expect(run.traffic!.cars).toBeGreaterThan(run.seconds);
    expect(run.traffic!.moving / run.traffic!.cars).toBeGreaterThanOrEqual(0.5);
  }, 120_000);

  it("warns when the streets look parked, and only with enough samples", () => {
    expect(trafficIssues({ cars: 1000, moving: 800, share: 0.8 })).toEqual([]);
    expect(trafficIssues({ cars: TRAFFIC_MIN_SAMPLES - 1, moving: 0, share: 0 })).toEqual([]);
    const w = trafficIssues({ cars: 1000, moving: 120, share: 0.12 });
    expect(w.map((i) => [i.code, i.severity])).toEqual([["playtest.open_traffic_stalled", "warn"]]);
    expect(w[0]!.message).toMatch(/12%/);
  });
});

