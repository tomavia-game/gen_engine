import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { Bot } from "./bot";

const root = path.join(__dirname, "../../../..");

describe("dropping through a platform the bot is walking away from (#307)", () => {
  it("goes back down Cliff Isle for the Gull Feather and wins", () => {
    const file = path.join(root, "packages/pipeline/smoke-results/reliability-c/a_rowing_adventure_across_foggy_islands_to_reach.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    spec.meta.gen = 3;
    const seed = spec.meta.seed;
    const bot = new Bot(createSim({ spec, world: buildWorld(spec, seed), seed }), spec, { seed, skill: "mid" });
    expect(bot.run().result.outcome).toBe("won");
  }, 60_000);
});
