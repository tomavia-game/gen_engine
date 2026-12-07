/** The death screen shows the engine's death line: a fall outside the boss's region never names the boss (#5). */
import { describe, expect, it } from "vitest";
import type { GameSpec, SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { asciiWorld, run } from "@gen/sim/testing";
import { hurtPlayer } from "@gen/sim/combat/damage";
import { spawnEnemy } from "@gen/sim/spawn";
import type { Game } from "@gen/sim";
import { deathScreenText } from "./deathText";

const MAP = `
  ##########
  #........#
  #...P....#
  #........#
  ##########`;

describe("death screen text", () => {
  it("names what knocked the player down, not the final boss, outside the boss's region", () => {
    const spec: GameSpec = structuredClone(FIXTURES.top_lanternfox!);
    spec.lose.text = "The Unread buried you in letters. Dodge its paper storm, then strike.";
    const g = createSim({ spec, world: asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: MAP }), seed: 1, autostart: true }) as Game;
    run(g, 2);
    const rat = spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!;
    hurtPlayer(g, 9999, { source: rat.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });
    const text = deathScreenText(spec, g.state as SimState);
    expect(text).toMatch(/^A Mill Rat knocked you down on the Marsh Road\./);
    expect(text).not.toContain("Unread");
  });

  it("falls back to the lose text when the state has no death line", () => {
    expect(deathScreenText({ lose: { death: "respawn", timeLimit: 0, text: "You fell." } }, {})).toBe("You fell.");
  });
});
