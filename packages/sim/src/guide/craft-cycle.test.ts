import { readFileSync } from "node:fs";
import type { GameSpec } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { Game } from "../game";
import { valeWorld } from "../open/survival/test-helpers";
import { place } from "../open/core/test-helpers";
import { Team } from "../entity";
import { spawnEnemy } from "../spawn";
import { recomputeGuide } from "./index";

const BUNDLE = new URL("../../../../docs/study/2026-12-17/bundles/last-ferry.json", import.meta.url);

function lastFerry(broken = false): GameSpec {
  const spec = (JSON.parse(readFileSync(BUNDLE, "utf8")) as { spec: GameSpec }).spec;
  if (broken) spec.objects = spec.objects.filter((o) => !o.id.startsWith("relay_box"));
  return spec;
}

describe("the guide on a recipe cycle (#280)", () => {
  it("does not tell a player with 4 Planks and no Scrap to make Planks", () => {
    const spec = lastFerry(true);
    const g = new Game({ spec, world: valeWorld(spec), seed: 1, autostart: true });
    g.inject({ quests: { boards_and_nails: 0 } });
    const home = g.world.areas.open!.anchors[spec.open!.home]!;
    place(g, home.x + 0.5, home.y + 2.5);
    const inv = g.state.player.inventory;
    inv.plank = 4;
    inv.scrap = 0;
    recomputeGuide(g);
    const guide = g.state.guide!;
    const said = `${guide.instruction} ${guide.reason ?? ""}`;
    expect(said).not.toMatch(/Make .*Planks?/);
    expect(said).not.toMatch(/Make .*Scrap/);
    expect(guide.instruction).toBe("Chop 6 Scraps on Rope Street.");
    expect(guide.reason).toBe("Fallen Street Trees need a Hatchet to mine.");

    const foe = spawnEnemy(g, "shambler", home.x + 6.5, home.y + 2.5, false)!;
    foe.team = Team.Hostile;
    recomputeGuide(g);
    expect(g.state.guide!.instruction).toMatch(/^Defeat enemies .*drop Scraps/);
    expect(g.state.guide!.target).toMatchObject({ x: foe.x, y: foe.y });
  });

  it("still names the craft when its input can be had", () => {
    const spec = lastFerry();
    const g = new Game({ spec, world: valeWorld(spec), seed: 1, autostart: true });
    g.inject({ quests: { boards_and_nails: 1 } });
    const home = g.world.areas.open!.anchors[spec.open!.home]!;
    place(g, home.x + 0.5, home.y + 2.5);
    const inv = g.state.player.inventory;
    inv.plank = 4;
    inv.scrap = 2;
    recomputeGuide(g);
    expect(g.state.guide!.instruction).toMatch(/Make a Workbench/);
  });
});
