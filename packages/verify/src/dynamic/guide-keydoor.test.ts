/**
 * The guide never routes through a door that needs an item the player does not hold while another
 * way is shut by something the player can get (a real-model detective, the first spec its ladder
 * played on 2026-12-14: the Brass Room Key sits in the Wine Cellar; the Guest Wing doors need it;
 * the cellar's own way from the Snowy Gardens needs only light, and the Storm Lantern is there).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { Game } from "@gen/sim";
import { completeStage } from "@gen/sim/logic/quests";
import { run } from "@gen/sim/testing";
import { buildWorld } from "@gen/worldgen";

describe("guide: a locked door that needs the key being fetched", () => {
  it("from the Grand Lobby, the key's stage sends the player for the lantern, not to the Guest Wing door", () => {
    const spec = parseSpec(JSON.parse(readFileSync(new URL("../solver/fixtures/detective-keydoor.json", import.meta.url), "utf8")));
    const g = new Game({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, autostart: true });
    for (let i = 0; i < 600 && g.d.state.mode !== "playing"; i++) run(g, 1);
    completeStage(g, "find_the_pearls");
    completeStage(g, "find_the_pearls");
    expect(g.d.quests.find((q) => q.id === "find_the_pearls")!.stage).toBe(2);
    run(g, 30);
    const guide = g.state.guide!;
    expect(guide.instruction).toMatch(/Storm Lantern/);
    expect(guide.target?.area).not.toBe("guest_wing");
  });
});
