import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIM_DEFEAT_LEFT, parseSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

interface Data { killsBy: Record<string, number>; areas: Record<string, unknown>; quests: { id: string; stage: number; base: number }[] }

function hollowOrbit(sim: number) {
  const spec = parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/data/derelict-nine/repro/specs/base-s1.json", import.meta.url), "utf8")).spec);
  spec.meta.seed = 23758;
  spec.meta.sim = sim;
  const q = spec.quests.find((x) => x.main)!;
  const asked = q.stages.length - 1;
  q.stages.splice(asked, 0, { text: "Defeat the Bloom", objective: { type: "defeat", ref: "bloom_brute", to: "", n: 1 }, then: [] });
  const world = buildWorld(spec, 23758);
  const g = createSim({ spec, world, seed: 1, autostart: true });
  const d = (g as unknown as { d: Data }).d;
  let brutes = 0;
  for (const id in world.areas) {
    const gone = world.areas[id]!.spawns.filter((sp) => sp.kind === "enemy" && sp.ref === "bloom_brute").map((sp) => sp.uid);
    if (gone.length) d.areas[id] = { gone, objs: {}, tiles: {}, visited: false };
    brutes += gone.length;
  }
  d.killsBy.bloom_brute = brutes;
  const at = d.quests.find((x) => x.id === q.id)!;
  at.stage = asked;
  at.base = brutes;
  for (let i = 0; i < 5; i++) g.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
  return { brutes, passed: at.stage - asked };
}

describe("Hollow Orbit, world seed 23758: every Bloom Brute fell before the step that asks for one", () => {
  it("the step passes and the finale follows; under the older rule the player is held for good", () => {
    expect(hollowOrbit(SIM_DEFEAT_LEFT).brutes).toBeGreaterThan(0);
    expect(hollowOrbit(SIM_DEFEAT_LEFT).passed).toBe(1);
    expect(hollowOrbit(SIM_DEFEAT_LEFT - 1).passed).toBe(0);
  });
});
