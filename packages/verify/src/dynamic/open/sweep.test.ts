import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { playMission } from "./playtest";

describe("a hunt whose targets are behind a door that opens when the room is clear", () => {
  it("clears the room and goes on (stored game make_gta, seed 9153, the finale)", () => {
    const file = fileURLToPath(new URL("../../../../pipeline/smoke-results/flesh-b/make_gta.json", import.meta.url));
    const j = JSON.parse(readFileSync(file, "utf8"));
    const spec = parseSpec(j.spec ?? j.bundle?.spec ?? j);
    const seed = 9153;
    const finale = missionPlan(spec).missions.find((m) => m.quest === "penthouse_roof")!;
    const { run, bot } = playMission(spec, buildWorld(spec, seed), seed, finale);
    expect(run.stuck?.note ?? "").not.toMatch(/no walkable path/);
    expect(run.outcome, JSON.stringify(run.stuck)).toBe("done");
    void bot;
  }, 240_000);
});
