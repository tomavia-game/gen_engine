/**
 * A survive stage that asks for more waves than the arena it is played in runs, while the other
 * wave region opens only when the stage is done (stored game regional-check/a_twin_stick_shooter,
 * seed 48748: "Survive 5 waves" against Seedling Bench's 4, the Great Greenhouse portal gated on
 * the stage's own flag). The stage is met once every wave the player can have reached has run.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

describe("survive: waves in places not yet reached do not hold the stage", () => {
  it("regional-check twin-stick: the mid bot passes Survive 5 waves at Seedling Bench and goes on", () => {
    const raw = JSON.parse(readFileSync(new URL("../../../pipeline/smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json", import.meta.url), "utf8"));
    const st = runStatic(parseSpec(raw.spec ?? raw.bundle?.spec ?? raw), {});
    const seed = st.spec.meta.seed;
    const { bot, run } = playthrough(st.spec, buildWorld(st.spec, seed), { seed, skill: "mid", hints: planHints({ static: st }) });
    const stuckOnWaves = run.result.stuck?.objective.includes("Survive") ?? false;
    expect(stuckOnWaves, JSON.stringify(run.result.stuck)).toBe(false);
    expect(bot.log.some((l) => /advanced: Reach the Giant Sunflower/.test(l))).toBe(true);
  }, 120_000);
});
