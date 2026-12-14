/** The death screen shows the engine's death line: a fall outside the boss's region never names the boss (#5). */
import { describe, expect, it } from "vitest";
import type { GameSpec, SimState } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { asciiWorld, run } from "@gen/sim/testing";
import { hurtPlayer } from "@gen/sim/combat/damage";
import { spawnEnemy } from "@gen/sim/spawn";
import type { Game } from "@gen/sim";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { HudStore, InputSource } from "../contracts";
import { Hud } from "./index";
import { deathScreenText, deathScreenTitle } from "./deathText";
import { endStats } from "./screens/endStats";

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

/** The whole HUD for a sim state, as the play page draws it. */
function hudHtml(spec: GameSpec, g: Game): string {
  const store: HudStore = { getState: () => g.state as SimState, drainEvents: () => [], subscribe: () => () => {} };
  const input = { kind: "keyboard", read: () => ({}), onKindChange: () => () => {}, pushUi: () => {}, consumePause: () => false, destroy: () => {} } as unknown as InputSource;
  return renderToStaticMarkup(createElement(Hud, {
    store, spec, assets: { base: "", slots: {}, assets: {} }, input, paused: false, onPauseToggle: () => {}, onRestart: () => {}, onVolume: () => {},
  }));
}

describe("the down card fits the cause (#134)", () => {
  it("calls spikes in a top-view game a knockdown, not a fall, and counts times down, not falls", () => {
    const spec: GameSpec = structuredClone(FIXTURES.top_lanternfox!);
    const g = createSim({ spec, world: asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: MAP }), seed: 1, autostart: true }) as Game;
    run(g, 2);
    hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
    expect(g.state.mode).toBe("dead");
    expect(deathScreenTitle(g.state as SimState)).toBe("Knocked down");
    const html = hudHtml(spec, g);
    expect(html).toContain("Knocked down");
    expect(html).toContain("The spikes knocked you down");
    expect(html).not.toMatch(/You fell|Falls/);
    expect(html).toContain("Knocked down 1 time");
  });

  it("calls a foe's blow a knockdown and a pit a fall", () => {
    const spec: GameSpec = structuredClone(FIXTURES.top_lanternfox!);
    const g = createSim({ spec, world: asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: MAP }), seed: 1, autostart: true }) as Game;
    run(g, 2);
    const rat = spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!;
    hurtPlayer(g, 9999, { source: rat.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: "melee" });
    expect(deathScreenTitle(g.state as SimState)).toBe("Knocked down");
    const pitMap = MAP.replace("#........#\n  ##########", "#....O...#\n  ##########");
    expect(pitMap).not.toBe(MAP);
    const p = createSim({ spec, world: asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: pitMap }), seed: 1, autostart: true }) as Game;
    run(p, 2);
    p.player.x = 5.5;
    p.player.y = 3.5;
    hurtPlayer(p, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
    expect(deathScreenTitle(p.state as SimState)).toBe("You fell");
    expect(deathScreenText(spec, p.state as SimState)).toMatch(/^You fell/);
  });

  it("an older build without a heading reads as a knockdown", () => {
    expect(deathScreenTitle({})).toBe("Knocked down");
  });
});

describe("the end card's numbers fit the game played (#134)", () => {
  const stats = { ticks: 600, deaths: 0, kills: 0, damageDealt: 0, damageTaken: 84, itemsCollected: 3, secretsFound: 0 };
  it("a game without fights shows no foes defeated and no damage dealt", () => {
    const mystery = { weapons: [{ id: "no_weapon", kind: "none" }] } as unknown as GameSpec;
    const labels = endStats(mystery, { stats }).map(([k]) => k);
    expect(labels).toEqual(["Time", "Damage taken", "Items"]);
    expect(labels).not.toContain("Falls");
  });
  it("a game with fights shows them, and counts times knocked down", () => {
    const labels = endStats(FIXTURES.top_lanternfox!, { stats: { ...stats, kills: 4, deaths: 1 } }).map(([k]) => k);
    expect(labels).toEqual(["Time", "Defeated", "Damage dealt", "Knocked down", "Damage taken", "Items"]);
  });
});
