import { describe, expect, it } from "vitest";
import type { Entity } from "./entity";
import { spawnEnemy } from "./spawn";
import { asciiWorld, run } from "./testing";
import { bareSpec, game, OPEN_TOP } from "./test-utils";
import { FIXTURES } from "@gen/spec/fixtures";
import { Game } from "./game";
import { hurtPlayer } from "./combat/damage";

function twoAreaGame() {
  const spec = structuredClone(FIXTURES.top_lanternfox!);
  const w = asciiWorld({
    start: "lowmarsh",
    areas: {
      lowmarsh: { view: "top", map: OPEN_TOP },
      mill_cellars: {
        view: "top", map: OPEN_TOP, anchors: { boss_door: { x: 5, y: 3.5 } },
        spawns: [{ uid: "u", kind: "boss", ref: "the_unread", x: 22, y: 6.5 }, { uid: "r1", kind: "enemy", ref: "mill_rat", x: 20, y: 3.5 }, { uid: "r2", kind: "enemy", ref: "mill_rat", x: 26, y: 9.5 }],
      },
    },
  });
  return new Game({ spec, world: w, seed: 2, autostart: true });
}

describe("inject", () => {
  it("applies every Injection field", () => {
    const g = twoAreaGame();
    g.inject({ area: "mill_cellars", anchor: "boss_door" });
    expect(g.state.areaId).toBe("mill_cellars");
    expect(g.player.x).toBe(5);
    g.inject({ pos: { x: 8, y: 6.5 } });
    expect(g.player.x).toBe(8);
    g.inject({ hpPct: 25 });
    expect(g.state.player.hp).toBe(Math.round(g.player.maxHp / 4));
    g.inject({ flags: { got_mail: true }, vars: { lamps: 3 }, items: { glim: 7, cellar_key: 1 }, abilities: ["swim"] });
    expect(g.state.flags.got_mail).toBe(true);
    expect(g.state.vars.lamps).toBe(3);
    expect(g.state.player.inventory).toMatchObject({ glim: 7, cellar_key: 1 });
    expect(g.state.player.abilities).toContain("swim");
    g.inject({ quests: { the_route: 5 } });
    expect(g.state.quests[0]).toMatchObject({ state: "active", stage: 5, text: "Face what waits below" });
    g.inject({ bossPhase: { ref: "the_unread", phase: 2 } });
    expect(g.state.boss?.phase).toBe(3);
    const boss = (g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
    expect(boss.hp).toBe(Math.floor(boss.maxHp * 0.33));
    g.inject({ clearEnemies: true });
    expect((g.state.entities as Entity[]).filter((e) => e.kind === "enemy").length).toBe(0);
    g.inject({ godMode: true });
    run(g, 120);
    expect(hurtPlayer(g, 50, { source: 0, element: "none", kb: 0, dirX: 0, dirY: 0 })).toBe(false);
    g.inject({ quests: { the_route: -1 } });
    run(g, 1);
    expect(g.state.quests[0]!.state).toBe("done");
    expect(g.state.mode).toBe("won");
  });
});

describe("balance and difficulty", () => {
  const hpOf = (balance?: Record<string, number>, difficulty: "relaxed" | "standard" | "tough" = "standard") => {
    const spec = bareSpec("top", (s) => (s.meta.difficulty = difficulty));
    const g = game(spec, asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP }), 1, balance);
    const e = spawnEnemy(g, "mill_rat", 3, 3, false)!;
    return { enemy: e.hp, dmg: e.dmg, player: g.player.maxHp, weapon: g.wstats[0]!.dmg };
  };

  it("SimOptions.balance multiplies enemy and player numbers, globally and per id", () => {
    const base = hpOf();
    expect(Math.abs(hpOf({ "enemy.hp": 2 }).enemy - base.enemy * 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(hpOf({ "mill_rat.hp": 3 }).enemy - base.enemy * 3)).toBeLessThanOrEqual(2);
    expect(Math.abs(hpOf({ "enemy.damage": 2 }).dmg - base.dmg * 2)).toBeLessThanOrEqual(1);
    expect(hpOf({ "player.damage": 1.5 }).weapon).toBeCloseTo(base.weapon * 1.5, 5);
  });

  it("the difficulty setting scales enemies and the player", () => {
    const std = hpOf();
    const relaxed = hpOf(undefined, "relaxed");
    const tough = hpOf(undefined, "tough");
    expect(relaxed.enemy).toBeLessThan(std.enemy);
    expect(relaxed.player).toBeGreaterThan(std.player);
    expect(tough.enemy).toBeGreaterThan(std.enemy);
    expect(tough.dmg).toBeGreaterThan(std.dmg);
  });

  it("boss balance keys apply", () => {
    const g = twoAreaGame();
    g.inject({ area: "mill_cellars" });
    const hp = (g.state.entities as Entity[]).find((e) => e.kind === "boss")!.maxHp;
    const g2 = new Game({ spec: g.spec, world: g.world, seed: 2, autostart: true, balance: { "boss.hp": 2 } });
    g2.inject({ area: "mill_cellars" });
    expect((g2.state.entities as Entity[]).find((e) => e.kind === "boss")!.maxHp).toBe(hp * 2);
  });
});
