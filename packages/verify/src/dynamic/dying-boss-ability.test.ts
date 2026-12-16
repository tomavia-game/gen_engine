/**
 * #230: round C's Ladle and Lid (kitchen-titans, play seed 183261282). On a flat floor the mid bot beat the Dough
 * Golem, decided the next boss needed a dash, walked back for the Whisk Boots chest and was shut out by the door
 * the next wave had closed. In the instant the Golem's health was gone and its arena had not opened yet the
 * navigator found no way on, asked whether a move the player lacks would give one, and answered "dash".
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { planHints } from "./shared";
import { playthrough } from "./playtest";

const SEED = 183261282;
function game(sim: number): { spec: GameSpec; balance: Record<string, number> } {
  const raw = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-16/bundles/kitchen-titans.json"), "utf8"));
  raw.spec.meta.sim = sim;
  return { spec: parseSpec(raw.spec), balance: raw.balance ?? {} };
}

describe("a beaten boss whose arena is still opening", () => {
  it("nothing in the game asks for the dash: no gate, and both places have a flat floor to their boss", () => {
    const { spec } = game(2);
    expect(spec.regions.flatMap((r) => r.connections).some((c) => c.gate?.kind === "ability")).toBe(false);
    expect(spec.objects.some((o) => o.gate?.kind === "ability")).toBe(false);
  });

  for (const sim of [2, 3]) {
    it(`the mid bot wins the whole game under simulation version ${sim} and never goes back for the Whisk Boots`, () => {
      const { spec, balance } = game(sim);
      const world = buildWorld(spec, SEED);
      const { bot, run } = playthrough(spec, world, { seed: SEED, skill: "mid", hints: planHints({}), balance });
      expect(run.result.stuck?.note ?? "").toBe("");
      expect(run.result.outcome).toBe("won");
      expect(bot.sim.state.player.abilities).not.toContain("dash");
    }, 120_000);
  }
});
