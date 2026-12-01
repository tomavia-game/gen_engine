import { describe, expect, it, vi } from "vitest";
import { FAIR, SIDE, TOP, type GameSpec, type SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import { spawnEnemy } from "../spawn";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";
import { enemyShot, startTell } from "./helpers";
import { ARCHETYPES, archetypeFor } from "./registry";

const enemyDef = (id: string, archetype: string, extra: Record<string, unknown> = {}) => ({
  id, name: id, archetype, look: { tags: "x" }, toughness: 2, speed: 3, power: 2, aggression: 3, element: "none",
  flying: false, minion: "", drops: [], behavior: "", ...extra,
}) as GameSpec["enemies"][number];

function arena(view: "side" | "top", map: string, enemies: GameSpec["enemies"], legend: Record<string, string>) {
  const spec = bareSpec(view, (s) => {
    s.enemies.push(...enemies);
    s.player.primary = "";
    s.player.secondary = "";
  });
  const lg: Record<string, { spawn: { kind: "enemy"; ref: string } }> = {};
  for (const [ch, ref] of Object.entries(legend)) lg[ch] = { spawn: { kind: "enemy", ref } };
  const g = game(spec, world({ map, legend: lg }, view));
  g.d.pl.godMode = true;
  return g;
}

const enemies = (g: ReturnType<typeof game>) => (g.state.entities as Entity[]).filter((e) => e.kind === "enemy");

describe("walker", () => {
  it("side: patrols a platform without walking off the ledges", () => {
    const g = arena("side", `
      ##############################
      #............................#
      #............................#
      #..........#####.............#
      #............................#
      #............................#
      #P...........................#
      ##############################`, [enemyDef("w", "walker")], {});
    const e = spawnEnemy(g, "w", 13.5, 3, false)!;
    let minX = 99;
    let maxX = 0;
    for (let i = 0; i < 600; i++) {
      run(g, 1);
      minX = Math.min(minX, e.x);
      maxX = Math.max(maxX, e.x);
    }
    expect(e.y).toBeCloseTo(3, 3);
    expect(minX).toBeLessThan(12);
    expect(maxX).toBeGreaterThan(15);
  });

  it("side: turns at walls", () => {
    const g = arena("side", `
      ##############################
      #............................#
      #P.......#.........#.........#
      ##############################`, [enemyDef("w", "walker")], {});
    const e = spawnEnemy(g, "w", 14.5, 3, false)!;
    for (let i = 0; i < 900; i++) {
      run(g, 1);
      expect(e.x).toBeGreaterThan(9.9);
      expect(e.x).toBeLessThan(19.1);
    }
  });
});

describe("chaser", () => {
  it("side: chases the player once in aggro range", () => {
    const g = arena("side", `
      ##############################
      #............................#
      #P..........c................#
      ##############################`, [enemyDef("c", "chaser", { aggression: 5 })], { c: "c" });
    run(g, 200);
    const e = enemies(g)[0]!;
    expect(e.x).toBeLessThan(3.5);
  });

  it("top: paths around a wall to reach the player", () => {
    const g = arena("top", `
      ##############################
      #............................#
      #.........#..................#
      #.........#..................#
      #...P.....#.....c............#
      #.........#..................#
      #.........#..................#
      #............................#
      ##############################`, [enemyDef("c", "chaser", { aggression: 5, speed: 4 })], { c: "c" });
    g.d.pl.godMode = true;
    const e = enemies(g)[0]!;
    e.ai.see = true;
    e.ai.st = "chase";
    run(g, 360);
    expect(Math.hypot(e.x - g.player.x, e.y - g.player.y)).toBeLessThan(1.5);
  });
});

describe("shooter", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: telegraphs for at least its tell time before firing, at a fair speed`, () => {
      const g = arena(view, view === "side" ? `
        ##############################
        #............................#
        #P..............s............#
        ##############################` : `
        ##############################
        #............................#
        #P..............s............#
        #............................#
        ##############################`, [enemyDef("s", "shooter", { aggression: 5 })], { s: "s" });
      const e = enemies(g)[0]!;
      e.ai.cd = 0;
      let tellAt = -1;
      let tellTicks = 0;
      let shotAt = -1;
      let speed = 0;
      for (let i = 0; i < 400 && shotAt < 0; i++) {
        const ev = run(g, 1);
        if (e.telegraphs.length) tellTicks++;
        for (const x of ev) {
          if (x.t === "tell" && x.id === e.id && tellAt < 0) tellAt = i;
          if (x.t === "shoot") {
            shotAt = i;
            speed = Math.hypot(g.state.entities.find((p) => p.kind === "projectile")!.vx, g.state.entities.find((p) => p.kind === "projectile")!.vy);
          }
        }
      }
      expect(tellAt).toBeGreaterThanOrEqual(0);
      expect(shotAt - tellAt).toBeGreaterThanOrEqual(Math.floor(FAIR.minTell * 60));
      expect(tellTicks).toBeGreaterThanOrEqual(Math.floor(FAIR.minTell * 60) - 1);
      const ps = view === "side" ? SIDE.runSpeed[2]! : TOP.moveSpeed[2]!;
      expect(speed).toBeLessThanOrEqual(ps * FAIR.maxProjectileSpeedRatio + 1e-6);
    });
  }
});

describe("fairness helpers", () => {
  it("startTell never warns for less than FAIR.minTell", () => {
    const g = arena("top", `
      ##########
      #P.......#
      ##########`, [enemyDef("s", "shooter", { aggression: 5 })], {});
    const e = spawnEnemy(g, "s", 5, 1.5, false)!;
    const tg = startTell(e, g, "x", "circle", 0, 0, 1, 0, 0, 0.05);
    expect(tg.dur).toBeGreaterThanOrEqual(FAIR.minTell);
    expect(tg.dur).toBeGreaterThanOrEqual(e.tellTime);
  });

  it("attacks without a completed tell are refused", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const g = arena("top", `
      ##########
      #P.......#
      ##########`, [enemyDef("s", "shooter")], {});
    const e = spawnEnemy(g, "s", 5, 1.5, false)!;
    expect(enemyShot(e, g, 0)).toBeNull();
    warn.mockRestore();
  });

  it("enemies spawn in a harmless, invulnerable state", () => {
    const g = arena("side", `
      ##########
      #P.......#
      ##########`, [enemyDef("c", "chaser")], {});
    g.d.pl.godMode = false;
    const e = spawnEnemy(g, "c", g.player.x, 2, true)!;
    const ev: SimEvent[] = run(g, 10);
    expect(ev.some((x) => x.t === "player_hurt")).toBe(false);
    expect(e.anim).toBe("spawn");
  });

  it("an unimplemented archetype falls back to chaser with one warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const g = arena("top", `
      ##########
      #P.......#
      ##########`, [], {});
    archetypeFor(g, "definitely_not_real");
    archetypeFor(g, "definitely_not_real");
    expect(archetypeFor(g, "definitely_not_real")).toBe(ARCHETYPES.chaser);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
