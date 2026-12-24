/** The death screen's line says what knocked the player down, where, and what to try (#5). */
import { describe, expect, it } from "vitest";
import { Tile } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { hurtPlayer } from "../combat/damage";
import { spawnEnemy } from "../spawn";
import { spawnBoss } from "../boss/machine";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP } from "../test-utils";

const BOSS_LOSE = "The Unread buried you in letters. Dodge its paper storm, then strike.";

function inRegion(region: string, death: "respawn" | "permadeath" = "respawn"): Game {
  const spec = bareSpec("top", (s) => {
    s.lose = { death, timeLimit: 0, text: BOSS_LOSE };
  });
  return game(spec, asciiWorld({ view: "top", id: region, region, map: OPEN_TOP }));
}

function knockDown(g: Game, by: Entity, kind: "melee" | "shot" = "melee"): void {
  hurtPlayer(g, 9999, { source: by.id, element: "none", kb: 0, dirX: 1, dirY: 0, kind });
}

describe("death line", () => {
  it("names the enemy and the place, not the final boss, for a fall outside the boss's region", () => {
    const g = inRegion("marsh_road");
    run(g, 2);
    knockDown(g, spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!);
    expect(g.state.mode).toBe("dead");
    expect(g.state.deathText).toBe("A Mill Rat knocked you down on the Marsh Road. Keep out of its reach and strike between its attacks. Fight one enemy at a time where you can.");
    expect(g.state.deathText).not.toContain("Unread");
  });

  it("says a shooter shot the player down, with the tip for shots", () => {
    const g = inRegion("marsh_road");
    run(g, 2);
    knockDown(g, spawnEnemy(g, "paper_wraith", g.player.x + 4, g.player.y, false)!, "shot");
    expect(g.state.deathText).toMatch(/^A Paper Wraith shot you down on the Marsh Road\. Watch for its aim line/);
  });

  it("keeps the model's lose text in the region of the boss it names while that boss's fight is on", () => {
    const g = inRegion("mill_cellars");
    run(g, 2);
    const boss = spawnBoss(g, "the_unread", g.player.x + 6, g.player.y)!;
    boss.boss!.st = "idle";
    knockDown(g, spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!);
    expect(g.state.deathText).toBe(BOSS_LOSE);
  });

  it("before the boss is met, a fall in its region names what knocked the player down (#287)", () => {
    // Round D, Sump Light (one life): a Drowned Miner ended the run two rooms before the boss and the card read
    // "The Deep Warden crushed you". The boss not there yet, or there and still dormant: the foe is named.
    for (const dormant of [false, true]) {
      const g = inRegion("mill_cellars", "permadeath");
      run(g, 2);
      if (dormant) expect(spawnBoss(g, "the_unread", g.player.x + 6, g.player.y)!.boss!.st).toBe("dormant");
      knockDown(g, spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!);
      expect(g.state.deathText).toMatch(/^A Mill Rat knocked you down /);
      expect(g.state.deathText).not.toContain("Unread");
      const end = run(g, 120).find((e) => e.t === "end");
      expect(end && end.t === "end" ? end.text : "").toMatch(/^A Mill Rat knocked you down /);
    }
  });

  it("keeps the lose text for the boss itself", () => {
    const g = inRegion("marsh_road");
    run(g, 2);
    knockDown(g, spawnBoss(g, "the_unread", g.player.x + 3, g.player.y)!);
    expect(g.state.deathText).toBe(BOSS_LOSE);
  });

  it("names spikes for a hazard fall, and clears the line on respawn", () => {
    const g = inRegion("lowmarsh");
    run(g, 2);
    hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
    expect(g.state.deathText).toBe("The spikes knocked you down in Lowmarsh Village. Go around the spikes, or dash over them.");
    run(g, 70);
    run(g, 1, { ui: { type: "respawn" } });
    expect(g.state.mode).toBe("playing");
    expect(g.state.deathText).toBeUndefined();
  });

  it("names a dash only to a hero who has one, and a fight only to one who can fight (#325)", () => {
    const line = (o: { abilities?: string[]; armed?: boolean; by?: (g: Game) => Entity; kind?: "melee" | "shot" | "area" }) => {
      const spec = bareSpec("top", (s) => {
        s.lose = { death: "respawn", timeLimit: 0, text: BOSS_LOSE };
        s.player.abilities = (o.abilities ?? []) as typeof s.player.abilities;
        if (o.armed === false) s.player.primary = s.player.secondary = s.player.special = "";
      });
      const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: OPEN_TOP }));
      run(g, 2);
      if (o.by) hurtPlayer(g, 9999, { source: o.by(g).id, element: "none", kb: 0, dirX: 1, dirY: 0, kind: o.kind ?? "melee" });
      else hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
      return g.state.deathText;
    };
    expect(line({ abilities: ["dash"] })).toMatch(/Go around the spikes, or dash over them\.$/);
    expect(line({ abilities: ["sprint"] })).toMatch(/Marsh Road\. Go around the spikes\.$/);
    const rat = (g: Game) => spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!;
    expect(line({ by: rat })).toMatch(/strike between its attacks/);
    expect(line({ by: rat, armed: false })).toMatch(/Marsh Road\. Keep out of its reach and go around it\.$/);
    expect(line({ by: rat, armed: false, kind: "shot" })).toMatch(/step aside before it fires\.$/);
  });

  it("tells a top-view hero who fell into a pit about the edge, not about jumping (#325)", () => {
    for (const [abilities, tip] of [[[], "Keep away from the edge."], [["dash"], "Keep away from the edge, or dash across."]] as const) {
      const spec = bareSpec("top", (s) => void (s.player.abilities = [...abilities]));
      const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: OPEN_TOP }));
      run(g, 2);
      g.grid.set(Math.floor(g.player.x), Math.floor(g.player.y), Tile.Pit);
      hurtPlayer(g, 9999, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0, kind: "hazard" });
      expect(g.state.deathTitle).toBe("You fell");
      expect(g.state.deathText).toBe(`You fell on the Marsh Road. ${tip}`);
    }
  });

  it("ends a permadeath run with the death line", () => {
    const g = inRegion("marsh_road", "permadeath");
    run(g, 2);
    knockDown(g, spawnEnemy(g, "mill_rat", g.player.x + 2, g.player.y, false)!);
    const ev = run(g, 120);
    const end = ev.find((e) => e.t === "end");
    expect(end && end.t === "end" ? end.text : "").toMatch(/^A Mill Rat knocked you down on the Marsh Road\./);
  });

  it("a time-limit loss says time ran out instead of naming the boss (#5)", () => {
    const timed = (text: string) => {
      const spec = bareSpec("top", (s) => {
        s.lose = { death: "respawn", timeLimit: 1, text };
      });
      const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", region: "marsh_road", map: OPEN_TOP }));
      const ev = run(g, 120);
      const end = ev.find((e) => e.t === "end");
      return { mode: g.state.mode, text: end && end.t === "end" ? end.text : "" };
    };
    const named = timed(BOSS_LOSE);
    expect(named.mode).toBe("lost");
    expect(named.text).toMatch(/^Time ran out\./);
    expect(named.text).not.toContain("Unread");
    // Lose text about the clock itself is kept.
    expect(timed("The tide came in before you rang the bell. Run straight for the Bell Tower.").text).toBe("The tide came in before you rang the bell. Run straight for the Bell Tower.");
  });
});
