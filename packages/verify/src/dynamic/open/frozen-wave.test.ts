/**
 * Issue #237 (round C, the published western city "Dust and Iron"): the Railhead Yards' waves begin inside one of
 * that district's buildings; the player leaves, the wave stays "running" for the rest of the game, and the
 * finale's "Defeat every enemy on the Trestle Bridge" never passed because a clear stage waited on any wave at
 * all. Played here on the game's own bundle and seed: the finale from its planned start, with such a wave left
 * behind in the saved game.
 */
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
    // The saved game of the study's chained run: wave 2 of 3 of the yards, active, its enemies in a building left long ago.
    const save = JSON.parse(sim.save()) as Record<string, unknown>;
    const wave = { n: 2, of: 3, t: 37.2, seconds: 45, spawned: [], active: true, region: "railhead_yards", by: {} };
    // The wave sits beside the count of waves cleared in the saved data.
    expect("wavesCleared" in save).toBe(true);
    save.wave = wave;
    sim.load(JSON.stringify(save));
    const { run } = playMission(spec, world, SEED, finale, { balance: b.balance ?? {} }, sim);
    expect(run.outcome, JSON.stringify(run.stuck ?? {})).toBe("done");
  }, 300_000);
});
