import { describe, expect, it } from "vitest";
import { HAZARD_EASE, type WorldObject } from "@gen/spec";
import { run } from "../testing";
import { bareSpec, FLAT_SIDE, game, OPEN_TOP, world } from "../test-utils";

const spikes = (sim: number | undefined, balance?: Record<string, number>): number => {
  const map = FLAT_SIDE.replace(/P\.\.\./, "P.^^");
  const g = game(bareSpec("side", (s) => { if (sim) s.meta.sim = sim; else delete s.meta.sim; }), world({ map }), 1, balance);
  run(g, 5);
  for (let i = 0; i < 120 && !g.state.stats.damageTaken; i++) run(g, 1, { moveX: 1 });
  return g.state.stats.damageTaken / g.state.player.maxHp;
};

const trap = (sim: number, balance?: Record<string, number>): number => {
  const g = game(bareSpec("top", (s) => {
    s.meta.sim = sim;
    s.objects = [{ id: "saw", type: "saw", region: s.regions[0]!.id } as WorldObject];
  }), world({ map: OPEN_TOP, spawns: [{ kind: "object", ref: "saw", uid: "saw", x: 12, y: 8 }] }), 1, balance);
  const saw = g.state.entities.find((e) => e.kind === "object")!;
  g.player.x = saw.x;
  g.player.y = saw.y;
  run(g, 30);
  return g.state.stats.damageTaken / g.state.player.maxHp;
};

describe("the hazard factor of the balance (SIM_HAZARD_EASE)", () => {
  it("lowers what spikes cost from simulation version 4", () => {
    expect(spikes(4)).toBeCloseTo(0.1, 2);
    expect(spikes(4, { [HAZARD_EASE.key]: 0.7 })).toBeCloseTo(0.07, 2);
  });

  it("is ignored by a game of an earlier version, or of none", () => {
    for (const v of [undefined, 1, 3]) expect(spikes(v, { [HAZARD_EASE.key]: 0.5 })).toBe(spikes(v));
  });

  it("never makes hazards harmless and never harder than written", () => {
    expect(spikes(4, { [HAZARD_EASE.key]: 0 })).toBeCloseTo(0.1 * HAZARD_EASE.floor, 2);
    expect(spikes(4, { [HAZARD_EASE.key]: 3 })).toBe(spikes(4));
  });

  it("reaches traps by the same number", () => {
    expect(trap(4)).toBeGreaterThan(0);
    expect(trap(4, { [HAZARD_EASE.key]: 0.5 })).toBeCloseTo(trap(4) / 2, 2);
    expect(trap(3, { [HAZARD_EASE.key]: 0.5 })).toBe(trap(3));
  });
});
