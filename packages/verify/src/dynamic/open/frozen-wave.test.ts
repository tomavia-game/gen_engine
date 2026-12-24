import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { createSim } from "@gen/sim";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission, startInjection, startPlacement } from "./playtest";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../../../../../docs/study/2026-12-16/data/dry-gulch");
const SEED = 135083790;

describe("a wave left behind in another district (#237)", () => {
  it("the finale of the stored western city is won with the Railhead Yards' wave still marked as running", () => {
    const b = JSON.parse(readFileSync(join(DIR, "bundle.json"), "utf8")) as { spec: unknown; balance?: Record<string, number> };
    const spec = parseSpec(b.spec);
    const world = buildWorld(spec, SEED);
    const finale = missionPlan(spec).missions.find((m) => m.kind === "finale")!;
    const sim = createSim({ spec, world, seed: SEED, autostart: true, balance: b.balance ?? {} });
    const inj = startInjection(spec, finale);
    const place = startPlacement(spec, world, finale)!;
    sim.inject({ ...inj, area: place.area, pos: place.pos });
    const save = JSON.parse(sim.save()) as Record<string, unknown>;
    const wave = { n: 2, of: 3, t: 37.2, seconds: 45, spawned: [], active: true, region: "railhead_yards", by: {} };
    expect("wavesCleared" in save).toBe(true);
    save.wave = wave;
    sim.load(JSON.stringify(save));
    const { run } = playMission(spec, world, SEED, finale, { balance: b.balance ?? {} }, sim);
    expect(run.outcome, JSON.stringify(run.stuck ?? {})).toBe("done");
  }, 300_000);
});
