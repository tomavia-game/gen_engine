/**
 * Review m3: race routes are built from (spec, world) when a race stage begins, so the minimum route length
 * (`MISSION.raceMinRoute`, issue #110) changes the race of every stored open world. The clock is measured along the
 * same route (`stageTimer`), so a longer race gets a longer clock. This plays the race activity of each stored round A
 * bundle with today's routes and checks the bot finishes it in time.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";
import { derivedSideStarts } from "./sides";

const BUNDLES = join(dirname(fileURLToPath(import.meta.url)), "../../../../../docs/study/2026-12-14/bundles");
const RACES = [
  ["cannery-row.json", "a3_bank_row_sprint"],
  ["ringside-couriers.json", "a1_ring_race"],
  ["sky-shepherd.json", "a2_wind_road_race"],
] as const;

describe("stored race activities with today's routes", () => {
  for (const [file, quest] of RACES) {
    it(`${file}: ${quest} is finished in time`, () => {
      const b = JSON.parse(readFileSync(join(BUNDLES, file), "utf8")) as { spec: unknown; balance?: Record<string, number> };
      const spec = parseSpec(b.spec);
      const world = buildWorld(spec, spec.meta.seed);
      const plan = missionPlan(spec);
      const start = plan.missions.find((m) => m.quest === quest) ?? derivedSideStarts(spec, plan).starts.find((m) => m.quest === quest);
      expect(start, "a start for the race").toBeTruthy();
      const { run } = playMission(spec, world, spec.meta.seed, start!, { balance: b.balance ?? {} });
      expect(run.outcome, run.log.slice(-6).join("\n")).toBe("done");
    }, 300_000);
  }
});
