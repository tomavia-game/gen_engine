import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAIR, GUARD_VIEW, NO_INPUT, SIM_GUARD_VIEW, SIM_VERSION, parseSpec } from "@gen/spec";
import { buildWorld } from "../../../worldgen/src/index";
import type { Entity } from "../entity";
import { Game } from "../game";
import { angDiff } from "../math";
import { spawnEnemy } from "../spawn";
import { run } from "../testing";
import { arena, def, mortal, room, steps } from "./test-arena";
import { lookDirs, sweepCovers } from "./looks";
import { MASK } from "../world/grid";

const FIELD = `
  ##############################
${"  #............................#\n".repeat(8)}  #P...........................#
${"  #............................#\n".repeat(9)}  ##############################`;

function posted(sim: number | undefined, map = FIELD, x = 15.5, y = 10.5) {
  const g = arena("top", map, [def("g", "guard", { aggression: 3 })], {}, (s) => {
    if (sim === undefined) delete s.meta.sim;
    else s.meta.sim = sim;
  });
  const e = spawnEnemy(g, "g", x, y, false)!;
  return { g, e };
}

const put = (g: Game, x: number, y: number) => {
  g.player.x = x;
  g.player.y = y;
};

function settle(g: Game, e: Entity) {
  put(g, 2, 2);
  steps(g, 1200, () => e.ai.st === "idle" && e.ai.lookT > GUARD_VIEW.hold * 0.9 && e.ai.lookT < GUARD_VIEW.hold);
  expect(e.ai.st).toBe("idle");
}

function crossing(sim: number | undefined, side: 1 | -1) {
  const { g, e } = posted(sim);
  run(g, 60);
  if (e.sight) settle(g, e);
  const face = e.sight?.dir ?? (e.facing >= 0 ? 0 : Math.PI);
  let noticed = false;
  for (let i = 0; i <= 40; i++) {
    const off = -2 + i * 0.1;
    put(g, e.ai.postX + Math.cos(face) * 3.5 * side - Math.sin(face) * off, e.ai.postY + Math.sin(face) * 3.5 * side + Math.cos(face) * off);
    run(g, 1);
    noticed ||= e.ai.st === "engage";
  }
  return noticed;
}

describe("a guard sees where it looks (SIM_GUARD_VIEW)", () => {
  it("is part of the current simulation version", () => {
    expect(SIM_VERSION).toBeGreaterThanOrEqual(SIM_GUARD_VIEW);
  });

  it("does not notice a player who crosses behind its back inside its circle", () => {
    expect(crossing(3, -1)).toBe(true);
    expect(crossing(SIM_GUARD_VIEW, -1)).toBe(false);
  });

  it("notices a player who crosses its view", () => {
    expect(crossing(SIM_GUARD_VIEW, 1)).toBe(true);
  });

  it("hears a player on its heels", () => {
    const { g, e } = posted(SIM_GUARD_VIEW);
    settle(g, e);
    put(g, e.x - Math.cos(e.sight!.dir) * (GUARD_VIEW.near - 0.1), e.y - Math.sin(e.sight!.dir) * (GUARD_VIEW.near - 0.1));
    run(g, 8);
    expect(e.sight!.alert).toBe(true);
  });

  it("turns on a guard that was hit from behind", () => {
    const { g, e } = posted(SIM_GUARD_VIEW);
    settle(g, e);
    put(g, e.x - Math.cos(e.sight!.dir) * 3, e.y - Math.sin(e.sight!.dir) * 3);
    e.hurtT = 0;
    run(g, 8);
    expect(e.sight!.alert).toBe(true);
  });

  it("does not see through a wall", () => {
    const wall = `
  ##############################
${"  #.................#..........#\n".repeat(8)}  #P................#..........#
${"  #.................#..........#\n".repeat(9)}  ##############################`;
    const { g, e } = posted(SIM_GUARD_VIEW, wall);
    put(g, 20.5, 10.5);
    steps(g, 900, () => {
      expect(e.ai.st).toBe("idle");
      const s = e.sight!;
      const east = s.rays.filter((_, i) => Math.abs(angDiff(s.dir + ((2 * i) / GUARD_VIEW.rays - 1) * s.half, 0)) < 0.1);
      for (const r of east) expect(r).toBeLessThanOrEqual(3);
    });
  });

  it("keeps the telegraph and the recovery once it has noticed the player", () => {
    const { g, e } = posted(SIM_GUARD_VIEW);
    mortal(g);
    settle(g, e);
    put(g, e.x + Math.cos(e.sight!.dir) * 2.5, e.y + Math.sin(e.sight!.dir) * 2.5);
    const at = { tell: -1, hit: -1, next: -1 };
    steps(g, 600, (i, ev) => {
      if (ev.some((x) => x.t === "tell" && x.id === e.id)) at.hit < 0 ? (at.tell = i) : (at.next = i);
      if (at.hit < 0 && ev.some((x) => x.t === "attack" && x.id === e.id)) at.hit = i;
      return at.next >= 0;
    });
    expect(at.tell).toBeGreaterThanOrEqual(0);
    expect(at.hit - at.tell).toBeGreaterThanOrEqual(Math.floor(FAIR.minTell * 60) - 1);
    expect(at.next - at.hit).toBeGreaterThanOrEqual(Math.floor(FAIR.minRecovery * 0.6 * 60) - 1);
  });
});

describe("a guard at its post turns", () => {
  const schedule = (sim: number | undefined, ticks = 1800) => {
    const { g, e } = posted(sim);
    const out: number[] = [];
    steps(g, ticks, () => void out.push(Math.round((e.sight?.dir ?? e.dir) * 1000) / 1000));
    return { out, e };
  };

  it("looks each open way in turn, on the same schedule every time", () => {
    const a = schedule(SIM_GUARD_VIEW);
    expect(new Set(a.out).size).toBeGreaterThan(4);
    expect(a.out).toEqual(schedule(SIM_GUARD_VIEW).out);
    expect(a.e.x).toBeCloseTo(15.5, 3);
    const held = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((d) => a.out.filter((x) => Math.abs(angDiff(x, d)) < 0.002).length);
    for (const n of held) expect(n).toBeGreaterThanOrEqual(GUARD_VIEW.hold * 60);
    expect(new Set(schedule(3).out).size).toBe(1);
  });

  it("looks along a corridor, never at its walls", () => {
    const { g } = posted(SIM_GUARD_VIEW, `
  ##############################
  #P...........................#
  #............................#
  ##############################`);
    expect(lookDirs(g.grid, 15.5, 1.5, 4.8, 0, MASK.walker)).toEqual([0, Math.PI]);
  });

  it("a post with one way out glances to both sides of it, and the way itself is free while it does", () => {
    const { g } = posted(SIM_GUARD_VIEW, `
  ##########
  #P.......#
  ##########`, 8.5, 1.5);
    const looks = lookDirs(g.grid, 8.5, 1.5, 4.8, 0, MASK.walker);
    expect(looks).toHaveLength(2);
    for (const d of looks) expect(Math.abs(angDiff(d, Math.PI))).toBeGreaterThan(GUARD_VIEW.half);
    expect(sweepCovers(looks, Math.PI)).toBe(true);
    expect(sweepCovers(looks, 0)).toBe(false);
  });

  it("in side view it looks left and right", () => {
    const g = arena("side", room("side"), [def("g", "guard", { aggression: 3 })], {}, (s) => void (s.meta.sim = SIM_GUARD_VIEW));
    put(g, 2, g.player.y);
    const e = spawnEnemy(g, "g", 16, g.player.y, false)!;
    const seen = new Set<number>();
    steps(g, 900, () => void seen.add(e.facing));
    expect([...seen].sort()).toEqual([-1, 1]);
  });
});

describe("a game stored before the rule plays as it was proved", () => {
  const trace = (file: string, sim: number | undefined) => {
    const b = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study", file), "utf8"));
    const spec = parseSpec(b.spec);
    if (sim === undefined) delete spec.meta.sim;
    else spec.meta.sim = sim;
    const isGuard = (ref: string) => spec.enemies.find((e) => e.id === ref)?.archetype === "guard";
    const world = buildWorld(spec, spec.meta.seed);
    const area = Object.values(world.areas).find((a) => a.spawns.some((s) => s.kind === "enemy" && isGuard(s.ref)))!;
    const post = area.spawns.find((s) => s.kind === "enemy" && isGuard(s.ref))!;
    const g = new Game({ spec, world, seed: spec.meta.seed, balance: b.balance, autostart: true });
    g.inject({ area: area.id, pos: { x: post.x - 3, y: post.y } });
    const h = createHash("sha256");
    let engaged = 0;
    for (let i = 0; i < 600; i++) {
      g.step({ ...NO_INPUT, moveX: i % 120 < 60 ? 0 : i % 240 < 120 ? 1 : -1 });
      h.update(JSON.stringify(g.state.entities));
      h.update(String(g.state.player.hp));
      if ((g.state.entities as Entity[]).some((e) => e.arch === "guard" && e.ai.st === "engage")) engaged++;
    }
    return { hash: h.digest("hex").slice(0, 16), engaged };
  };

  for (const [file, hash] of [["2026-12-23/bundles/museum-night.json", "a08f0f4f269d8310"], ["2026-12-14-b/bundles/drowned-archive.json", "7a1dbdb67f772a83"]] as const) {
    it(`${file}: the same entities tick by tick without meta.sim and at version 3`, () => {
      for (const sim of [undefined, 3]) {
        const t = trace(file, sim);
        expect(t.engaged).toBeGreaterThan(200);
        expect(t.hash).toBe(hash);
      }
      expect(trace(file, SIM_GUARD_VIEW).hash).not.toBe(hash);
    });
  }
});
