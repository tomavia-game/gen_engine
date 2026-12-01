/** Defining behaviour of the ranged and flying archetypes, in both views. */
import { describe, expect, it } from "vitest";
import { FAIR, SIDE, TOP, t5 } from "@gen/spec";
import type { Entity } from "../entity";
import { damage } from "../combat/damage";
import { spawnEnemy } from "../spawn";
import { run } from "../testing";
import { arena, def, mortal, room, steps } from "./test-arena";
import { orbitRadius } from "./archetypes/orbiter";

const shots = (g: ReturnType<typeof arena>, owner: number) =>
  (g.state.entities as Entity[]).filter((x) => x.kind === "projectile" && x.proj?.owner === owner);

describe("flyer", () => {
  it("side: ignores gravity, cruises above the player, swoops after a line tell, then climbs back", () => {
    const g = arena("side", room("side"), [def("f", "flyer", { aggression: 5 })]);
    const e = spawnEnemy(g, "f", 10, 4, false)!;
    expect(e.gravity).toBe(false);
    e.ai.cd = 1;
    run(g, 50);
    expect(e.y).toBeLessThan(g.player.y - 1.5);
    let swoopV = 0;
    let lowest = 0;
    let rose = false;
    steps(g, 300, () => {
      if (e.ai.st === "swoop") {
        swoopV = Math.max(swoopV, Math.hypot(e.vx, e.vy));
        lowest = Math.max(lowest, e.y);
      }
      if (swoopV && e.ai.st === "idle" && e.y < lowest - 1) rose = true;
      return rose;
    });
    expect(swoopV).toBeGreaterThan(e.ai.speed * 1.5);
    expect(lowest).toBeGreaterThan(g.player.y - 1.5);
    expect(rose).toBe(true);
  });

  it("top: crosses water and pits that block walkers", () => {
    const map = `
      ##############################
      #............~~~.............#
      #............~~~.............#
      #...P........OOO.............#
      #............~~~.............#
      #............~~~.............#
      ##############################`;
    const g = arena("top", map, [def("f", "flyer", { aggression: 5 }), def("w", "chaser", { aggression: 5 })]);
    const f = spawnEnemy(g, "f", 17, 3.5, false)!;
    const w = spawnEnemy(g, "w", 17, 2.5, false)!;
    run(g, 400);
    expect(f.x).toBeLessThan(13);
    expect(w.x).toBeGreaterThan(15.5);
  });
});

describe("turret", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: never moves, fires on a rhythm, and needs line of sight`, () => {
      const g = arena(view, room(view), [def("t", "turret", { aggression: 3, power: 2 })]);
      mortal(g);
      const e = spawnEnemy(g, "t", g.player.x + 6, g.player.y, false)!;
      const x0 = e.x;
      const y0 = e.y;
      const fired: number[] = [];
      steps(g, 600, (i, ev) => {
        if (ev.some((x) => x.t === "shoot")) fired.push(i);
        if (i === 100) damage(g, e, 1, { source: g.player.id, element: "none", kb: 20, dirX: 1, dirY: 0, kind: "melee" });
      });
      expect(e.x).toBeCloseTo(x0, 5);
      expect(e.y).toBeCloseTo(y0, 5);
      expect(fired.length).toBeGreaterThanOrEqual(3);
      // Fixed rhythm: equal gaps between volleys.
      const gaps = fired.slice(1).map((t, i) => t - fired[i]!);
      expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(25);

      const blocked = arena(view, view === "side" ? `
        ##############################
        #............................#
        #............................#
        #.......#....................#
        #.......#....................#
        #.......#....................#
        #P......#....................#
        ##############################` : `
        ##############################
        #.......#....................#
        #.......#....................#
        #.......#....................#
        #.......#....................#
        #P......#....................#
        #.......#....................#
        #.......#....................#
        #.......#....................#
        #.......#....................#
        ##############################`, [def("t", "turret", { aggression: 3 })]);
      spawnEnemy(blocked, "t", blocked.player.x + 10, blocked.player.y, false);
      expect(run(blocked, 600).some((x) => x.t === "tell" || x.t === "shoot")).toBe(false);
    });

    it(`${view}: rotating turrets fire a turning cross; burst turrets fire three down one line`, () => {
      const g = arena(view, room(view), [def("r", "turret", { power: 4, aggression: 3 }), def("b", "turret", { power: 2, aggression: 4 })]);
      const r = spawnEnemy(g, "r", g.player.x + 6, g.player.y - (view === "side" ? 0 : 0), false)!;
      r.ai.cd = 0;
      const dirs: number[] = [];
      steps(g, 200, (_i, ev) => {
        for (const x of ev) if (x.t === "shoot" && g.get(x.id)?.proj?.owner === r.id) dirs.push(x.dir);
        return dirs.length >= 8;
      });
      expect(dirs.length).toBeGreaterThanOrEqual(8);
      const norm = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      expect(Math.abs(norm(dirs[4]!) - norm(dirs[0]! + Math.PI / 4))).toBeLessThan(0.01);

      const g2 = arena(view, room(view), [def("b", "turret", { power: 2, aggression: 4 })]);
      const b = spawnEnemy(g2, "b", g2.player.x + 6, g2.player.y, false)!;
      b.ai.cd = 0;
      const bd: number[] = [];
      steps(g2, 120, (_i, ev) => {
        for (const x of ev) if (x.t === "shoot") bd.push(x.dir);
      });
      expect(bd.length).toBe(3);
      expect(Math.max(...bd) - Math.min(...bd)).toBeLessThan(1e-9);
    });
  }
});

describe("lobber", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: marks the landing spot, the bomb arcs and explodes on the mark`, () => {
      const g = arena(view, room(view), [def("l", "lobber", { aggression: 5 })]);
      const e = spawnEnemy(g, "l", g.player.x + 6, g.player.y, false)!;
      e.ai.cd = 0;
      let mark: { x: number; y: number; r: number } | null = null;
      let boom: { x: number; y: number } | null = null;
      let rose = false;
      let fell = false;
      steps(g, 300, (_i, ev) => {
        const tg = e.telegraphs[0];
        if (tg) mark = { x: tg.x, y: tg.y, r: tg.r };
        for (const s of shots(g, e.id)) {
          if (view === "side") {
            if (s.vy < -0.5) rose = true;
            if (s.vy > 0.5) fell = true;
          } else if (s.z > 0.5) rose = fell = true;
        }
        for (const x of ev) if (x.t === "explosion") boom = { x: x.x, y: x.y };
        return !!boom;
      });
      expect(mark).not.toBeNull();
      expect(boom).not.toBeNull();
      expect(rose && fell).toBe(true);
      expect(Math.hypot(boom!.x - mark!.x, boom!.y - mark!.y)).toBeLessThan(0.8);
    });
  }
});

describe("sniper", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: laser sight, then one fast heavy shot; backs away when approached`, () => {
      const g = arena(view, room(view), [def("s", "sniper", { aggression: 3, power: 2 })]);
      const e = spawnEnemy(g, "s", g.player.x + 9, g.player.y, false)!;
      e.ai.cd = 0;
      let line = false;
      let shot: Entity | null = null;
      steps(g, 200, (_i, ev) => {
        if (e.telegraphs[0]?.shape === "line" && e.telegraphs[0].w < 0.2) line = true;
        for (const x of ev) if (x.t === "shoot") shot = g.get(x.id) ?? null;
        return !!shot;
      });
      expect(line).toBe(true);
      expect(shot).not.toBeNull();
      const ps = view === "side" ? t5(SIDE.runSpeed, g.spec.player.speed) : t5(TOP.moveSpeed, g.spec.player.speed);
      expect(Math.hypot(shot!.vx, shot!.vy)).toBeCloseTo(ps * FAIR.maxProjectileSpeedRatio, 5);
      expect(shot!.proj!.dmg).toBe(e.dmg * 2);
      // Approach: it retreats.
      g.player.x = e.x - 3;
      const x0 = e.x;
      run(g, 90);
      expect(e.x).toBeGreaterThan(x0 + 0.5);
    });
  }
});

describe("orbiter", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: circles the player at its radius and fires inward`, () => {
      const g = arena(view, view === "side" ? `
        ##############################
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        ##############################` : `
        ##############################
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #P...........................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        #............................#
        ##############################`, [def("o", "orbiter", { aggression: 3, speed: 3 })]);
      const p = g.player;
      p.x = 14;
      if (view === "top") p.y = 8.5;
      const e = spawnEnemy(g, "o", p.x + 4, view === "side" ? p.y - 0.4 : p.y, false)!;
      const R = orbitRadius(e);
      e.ai.cd = 99;
      run(g, 120);
      let turned = 0;
      let prevA = Math.atan2(e.y - p.y, e.x - p.x);
      steps(g, 400, () => {
        const pcy = view === "side" ? p.y - p.h / 2 : p.y;
        const ecy = view === "side" ? e.y - e.h / 2 : e.y;
        const d = Math.hypot(e.x - p.x, ecy - pcy);
        expect(Math.abs(d - R)).toBeLessThan(1.0);
        const a = Math.atan2(ecy - pcy, e.x - p.x);
        let da = a - prevA;
        if (da > Math.PI) da -= 2 * Math.PI;
        if (da < -Math.PI) da += 2 * Math.PI;
        // Side view: a grounded player leaves only the upper arc, which it sweeps back and forth.
        turned += view === "side" ? Math.abs(da) : da;
        prevA = a;
      });
      expect(Math.abs(turned)).toBeGreaterThan(Math.PI);
      e.ai.cd = 0;
      let dir = NaN;
      steps(g, 120, (_i, ev) => {
        for (const x of ev) if (x.t === "shoot") dir = x.dir;
        return !Number.isNaN(dir);
      });
      const pcy = view === "side" ? p.y - p.h / 2 : p.y;
      const ecy = view === "side" ? e.y - e.h / 2 : e.y;
      expect(Math.cos(dir - Math.atan2(pcy - ecy, p.x - e.x))).toBeGreaterThan(0.95);
    });
  }
});
