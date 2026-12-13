/**
 * A defeat step in an open world sends the player after a foe they can reach now. A thug just across a shut
 * district crossing (the reference city's Cinder Yards before its bridge is down) can be nearer than one in an open
 * district, but the guide once named it and sent the player to open the bridge instead of to the fight in reach.
 */
import { districtAt, type GameSpec } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { Team, type Entity } from "../entity";
import type { Game } from "../game";
import { openGame, openSpec, place, plain } from "../open/core/test-helpers";
import { spawnEnemy } from "../spawn";
import { recomputeGuide } from "./index";

const spec = (): GameSpec =>
  openSpec("open_saltmarrow", false, (s) => {
    plain(s);
    const m1 = s.quests.find((q) => q.id === "m1_wheels")!;
    m1.stages = [{ ...m1.stages[0]!, text: "Defeat a Nightjar Thug", objective: { type: "defeat", ref: "nightjar_thug", n: 1 } as never, begin: [], fail: [] }];
  });

/** A point in one district with a point of another district a few tiles away. */
function border(g: Game, here: string, there: string): { x: number; y: number; ox: number; oy: number } {
  const a = g.world.areas.open!;
  for (let y = 2; y < a.h - 2; y++)
    for (let x = 2; x < a.w - 2; x++) {
      if (districtAt(a, x + 0.5, y + 0.5) !== here) continue;
      for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]] as const)
        if (districtAt(a, x + dx + 0.5, y + dy + 0.5) === there) return { x: x + 0.5, y: y + 0.5, ox: x + dx + 0.5, oy: y + dy + 0.5 };
    }
  throw new Error(`no border between ${here} and ${there}`);
}

/** A thug that has turned on the player (the faction's thugs start neutral). */
function foe(g: Game, x: number, y: number): Entity {
  const e = spawnEnemy(g, "nightjar_thug", x, y, false)!;
  e.team = Team.Hostile;
  return e;
}

describe("an open-world defeat step", () => {
  it("names the foe the player can reach, not a nearer one behind a shut crossing", () => {
    const g = openGame(spec());
    g.inject({ quests: { m1_wheels: 0 } });
    const a = g.world.areas.open!;
    const b = border(g, "harbor_row", "cinder_yards");
    place(g, b.x, b.y);
    const sealed = foe(g, b.ox, b.oy);
    const open = foe(g, b.x + (b.x - b.ox) * 3, b.y + (b.y - b.oy) * 3);
    expect(districtAt(a, sealed.x, sealed.y)).toBe("cinder_yards");
    expect(districtAt(a, open.x, open.y)).toBe("harbor_row");
    recomputeGuide(g);
    expect(g.state.guide?.target).toMatchObject({ area: "open", x: open.x, y: open.y });
    expect(g.state.guide?.instruction).toBe("Defeat a Nightjar Thug in Harbor Row.");

    // Once the bridge is down the nearer one is the one to fight.
    g.inject({ flags: { bridge_down: true } });
    recomputeGuide(g);
    expect(g.state.guide?.target).toMatchObject({ area: "open", x: sealed.x, y: sealed.y });
  });

  it("prefers a placed foe in reach to a live one behind a shut crossing", () => {
    const g = openGame(spec());
    g.inject({ quests: { m1_wheels: 0 } });
    const b = border(g, "harbor_row", "cinder_yards");
    place(g, b.x, b.y);
    for (const e of g.state.entities as Entity[]) if (e.ref === "nightjar_thug") e.alive = false;
    const sealed = foe(g, b.ox, b.oy);
    // The thugs placed in open districts but not streamed in yet are in reach, so the guide names one of those.
    recomputeGuide(g);
    expect(g.state.guide?.target).not.toMatchObject({ x: sealed.x, y: sealed.y });
    expect(g.state.guide?.instruction).toMatch(/^Defeat a Nightjar Thug/);
  });
});
