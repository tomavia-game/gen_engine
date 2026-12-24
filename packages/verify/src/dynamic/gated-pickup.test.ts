import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NO_INPUT, parseSpec, SIM_PICKUP_GATE, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { playthrough } from "./playtest";
import { planHints } from "./shared";

const read = (path: string): { spec: GameSpec; balance?: Record<string, number> } => {
  const j = JSON.parse(readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8"));
  return { spec: parseSpec(j.spec ?? j.bundle.spec), balance: j.balance };
};
const SMOKE = "packages/pipeline/smoke-results";
const RAMEN = "docs/study/2026-12-23/bundles/ramen-run.json";
const MUSEUM = "docs/study/2026-12-23/bundles/museum-night.json";
const MINE = "docs/study/2026-12-17/bundles/flooded-mine.json";
const VALE = `${SMOKE}/flesh-a/an_open_world_fantasy_kingdom_where_you_ride_a_h.json`;
const STORED = [
  RAMEN, MUSEUM, MINE, VALE,
  `${SMOKE}/text-after/a_metroidvania_lite_in_a_sunken_clockwork_city.json`,
  `${SMOKE}/flesh-a/an_open_world_crime_city_where_you_start_as_a_ge.json`,
];
const at = (spec: GameSpec, sim: number): GameSpec => ({ ...spec, meta: { ...spec.meta, sim } });
const gated = (spec: GameSpec) => spec.objects.findIndex((o) => o.type === "pickup" && !!o.gate);
const GATE_CODES = ["progress.gate_unsatisfiable", "progress.circular"];

describe("stored games with a gate on a pickup (#323)", () => {
  it("every one of them can meet that gate", () => {
    for (const path of STORED) {
      const { spec } = read(path);
      const i = gated(spec);
      expect(i, path).toBeGreaterThanOrEqual(0);
      const found = runStatic(at(spec, SIM_PICKUP_GATE), {}).issues.filter((x) => GATE_CODES.includes(x.code) && x.path === `objects[${i}].gate`);
      expect(found, path).toEqual([]);
    }
  }, 120_000);

  it("the static check names a gate whose ability lies behind the pickup", () => {
    const { spec } = read(RAMEN);
    const kelp = spec.objects[gated(spec)]!;
    for (const r of spec.regions) for (const b of r.beats) if (b.ref === "swim_ring") b.ref = "";
    spec.objects.push({ ...kelp, id: "ring_chest", type: "chest", name: "Ring Chest", gate: { kind: "items", ref: kelp.item, n: 1 }, item: "swim_ring" });
    const codes = runStatic(at(spec, SIM_PICKUP_GATE), {}).issues.filter((x) => x.path === `objects[${gated(spec)}].gate`).map((x) => x.code);
    expect(codes.some((c) => GATE_CODES.includes(c)), codes.join()).toBe(true);
  });

  it("Lantern Broth: the kelp is taken with the Swim Ring at version 4, without it as stored, and the bots win both", () => {
    const { spec, balance } = read(RAMEN);
    for (const sim of [3, SIM_PICKUP_GATE]) {
      const s = at(spec, sim);
      const hints = planHints({ static: runStatic(s, {}) });
      for (const skill of ["low", "mid", "high"] as const) {
        const { run, bot } = playthrough(s, buildWorld(s, s.meta.seed), { seed: s.meta.seed, skill, hints, balance });
        expect(run.result.outcome, `sim ${sim} ${skill}`).toBe("won");
        expect(bot.sim.state.player.abilities.includes("swim"), `sim ${sim} ${skill}`).toBe(sim === SIM_PICKUP_GATE);
      }
    }
  }, 300_000);

  it("the other two study games are won at version 4", () => {
    for (const path of [MUSEUM, MINE]) {
      const { spec, balance } = read(path);
      const s = at(spec, SIM_PICKUP_GATE);
      const { run } = playthrough(s, buildWorld(s, s.meta.seed), { seed: s.meta.seed, skill: "mid", hints: planHints({ static: runStatic(s, {}) }), balance });
      expect(run.result.outcome, path).toBe("won");
    }
  }, 300_000);

  it("an open world's pickup follows the same rule", () => {
    const { spec } = read(VALE);
    const world = buildWorld(spec, spec.meta.seed);
    const def = spec.objects[gated(spec)]!;
    const [area, spawn] = Object.values(world.areas).flatMap((a) => a.spawns.filter((x) => x.ref === def.id).map((x) => [a.id, x] as const))[0]!;
    const takes = (sim: number, abilities: string[]) => {
      const game = createSim({ spec: at(spec, sim), world, seed: 1, autostart: true });
      game.inject({ area, pos: { x: spawn.x, y: spawn.y }, abilities } as Parameters<typeof game.inject>[0]);
      for (let i = 0; i < 60; i++) game.step(NO_INPUT);
      return game.state.player.inventory[def.item] ?? 0;
    };
    expect(takes(3, ["sprint"])).toBe(1);
    expect(takes(SIM_PICKUP_GATE, ["sprint"])).toBe(0);
    expect(takes(SIM_PICKUP_GATE, ["sprint", "climb"])).toBe(1);
  }, 60_000);
});
