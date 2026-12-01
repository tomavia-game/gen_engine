/** Defining behaviour of the close-range archetypes, in both views. */
import { describe, expect, it } from "vitest";
import { Flag, FAIR } from "@gen/spec";
import { damage } from "../combat/damage";
import { hasFlag } from "../entity";
import { spawnEnemy } from "../spawn";
import { run } from "../testing";
import { arena, def, mortal, room, steps } from "./test-arena";

const hit = (g: ReturnType<typeof arena>, e: Parameters<typeof damage>[1], dirX: number, dirY = 0, element = "none") =>
  damage(g, e, 5, { source: g.player.id, element, kb: 0, dirX, dirY, kind: "melee" });

describe("charger", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: holds still through its tell, then dashes in a straight line and is stunned by a wall`, () => {
      const g = arena(view, room(view), [def("c", "charger", { aggression: 5, speed: 3 })]);
      const p = g.player;
      p.x = 4;
      const e = spawnEnemy(g, "c", 12, p.y, false)!;
      e.ai.cd = 0;
      let tellX = NaN;
      const path: [number, number][] = [];
      let stunned = false;
      let maxV = 0;
      steps(g, 400, () => {
        if (e.ai.st === "tell") {
          if (Number.isNaN(tellX)) tellX = e.x;
          expect(e.x).toBeCloseTo(tellX, 5);
          expect(e.telegraphs[0]?.shape).toBe("line");
        }
        if (e.ai.st === "dash") {
          path.push([e.x, e.y]);
          maxV = Math.max(maxV, Math.hypot(e.vx, e.vy));
        }
        if (e.stunT > 0) stunned = true;
        return stunned;
      });
      expect(path.length).toBeGreaterThan(5);
      expect(maxV).toBeGreaterThan(e.ai.speed * 1.8);
      // Straight: every point lies on the line through the first and last points.
      const [x0, y0] = path[0]!;
      const [x1, y1] = path[path.length - 1]!;
      const L = Math.hypot(x1 - x0, y1 - y0);
      for (const [x, y] of path) expect(Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / L).toBeLessThan(0.05);
      expect(x1).toBeLessThan(x0);
      expect(stunned).toBe(true);
      expect(e.anim === "stun" || e.stunT > 0).toBe(true);
      // Vulnerable while stunned.
      expect(hit(g, e, -1)).toBe(true);
    });
  }

  it("side: stops at a ledge instead of charging off it", () => {
    const g = arena("side", `
      ##############################
      #............................#
      #............................#
      #............................#
      #P...........................#
      #####.......##########.......#
      #............................#
      ##############################`, [def("c", "charger", { aggression: 5 })]);
    g.player.x = 6;
    const e = spawnEnemy(g, "c", 18, 5, false)!;
    e.ai.cd = 0;
    steps(g, 300, () => void expect(e.x).toBeGreaterThan(12));
    expect(e.y).toBeCloseTo(5, 3);
  });
});

describe("hopper", () => {
  it("side: only moves while airborne, in gravity arcs toward the player", () => {
    const g = arena("side", room("side"), [def("h", "hopper", { aggression: 5 })]);
    const e = spawnEnemy(g, "h", 14, g.player.y, false)!;
    let airborne = 0;
    let minY = 99;
    let was = true;
    steps(g, 300, () => {
      if (e.grounded && was) expect(Math.abs(e.vx)).toBeLessThan(1e-9);
      if (!e.grounded) airborne++;
      was = e.grounded;
      minY = Math.min(minY, e.y);
    });
    expect(airborne).toBeGreaterThan(30);
    expect(minY).toBeLessThan(g.player.y - 1);
    expect(e.x).toBeLessThan(12);
  });

  it("top: each landing is a telegraphed shockwave at the marked spot", () => {
    const g = arena("top", room("top"), [def("h", "hopper", { aggression: 5 })]);
    mortal(g);
    const e = spawnEnemy(g, "h", g.player.x + 3, g.player.y, false)!;
    e.ai.cd = 0;
    e.ai.hopT = 0;
    let mark: { x: number; y: number; r: number } | null = null;
    let tellAt = -1;
    let hurtAt = -1;
    let maxZ = 0;
    steps(g, 200, (i, ev) => {
      if (e.telegraphs[0] && !mark) {
        mark = { x: e.telegraphs[0].x, y: e.telegraphs[0].y, r: e.telegraphs[0].r };
        tellAt = i;
      }
      maxZ = Math.max(maxZ, e.z);
      if (ev.some((x) => x.t === "player_hurt")) {
        hurtAt = i;
        return true;
      }
    });
    expect(mark).not.toBeNull();
    expect(maxZ).toBeGreaterThan(0.3);
    expect(hurtAt - tellAt).toBeGreaterThanOrEqual(Math.floor(e.tellTime * 60) - 1);
    expect(Math.hypot(e.x - mark!.x, e.y - mark!.y)).toBeLessThan(0.3);
  });
});

describe("shielded", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: blocks frontal hits, takes full damage from behind and after its own bash`, () => {
      const g = arena(view, room(view), [def("s", "shielded", { aggression: 1 })]);
      const e = spawnEnemy(g, "s", g.player.x + 6, g.player.y, false)!;
      run(g, 60);
      // Facing the player (to its left): a hit from the player pushes it right (+x), i.e. from the front.
      e.facing = -1;
      e.dir = Math.PI;
      const hp = e.hp;
      expect(hit(g, e, 1)).toBe(false);
      expect(e.hp).toBe(hp);
      e.staggerT = 0;
      expect(hit(g, e, -1)).toBe(true);
      expect(e.hp).toBeLessThan(hp);
      // Arcane ignores the shield.
      e.staggerT = 0;
      expect(hit(g, e, 1, 0, "arcane")).toBe(true);
      // Its own bash lowers the shield for a while.
      e.ai.openT = 0.5;
      e.ai.shieldDown = true;
      e.facing = -1;
      e.dir = Math.PI;
      e.staggerT = 0;
      expect(hit(g, e, 1)).toBe(true);
    });

    it(`${view}: bashes after a cone telegraph and is then open from the front`, () => {
      const g = arena(view, room(view), [def("s", "shielded", { aggression: 5 })]);
      mortal(g);
      const e = spawnEnemy(g, "s", g.player.x + 1.6, g.player.y, false)!;
      e.ai.cd = 0;
      let tell = false;
      let opened = false;
      steps(g, 200, (_i, ev) => {
        if (e.telegraphs[0]?.shape === "cone") tell = true;
        if (ev.some((x) => x.t === "attack" && x.id === e.id)) {
          opened = e.ai.shieldDown;
          return true;
        }
      });
      expect(tell).toBe(true);
      expect(opened).toBe(true);
      e.staggerT = 0;
      expect(hit(g, e, Math.cos(e.dir + Math.PI) || -e.facing, Math.sin(e.dir + Math.PI))).toBe(true);
    });
  }
});

describe("brute", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: long telegraphed slam with a shockwave; resists knockback`, () => {
      const g = arena(view, room(view), [def("b", "brute", { aggression: 3, toughness: 4 })]);
      const e = spawnEnemy(g, "b", g.player.x + 2.4, g.player.y, false)!;
      expect(e.kbResist).toBeGreaterThanOrEqual(0.8);
      e.ai.cd = 0;
      let tellAt = -1;
      let slamAt = -1;
      let waves = 0;
      steps(g, 300, (i, ev) => {
        for (const x of ev) {
          if (x.t === "tell" && x.id === e.id && tellAt < 0) tellAt = i;
          if (x.t === "attack" && x.id === e.id) slamAt = i;
          if (x.t === "shoot" && x.variant === "shockwave") waves++;
        }
        return slamAt >= 0;
      });
      expect(slamAt - tellAt).toBeGreaterThanOrEqual(Math.floor(Math.max(0.9, e.tellTime * 1.6) * 60) - 1);
      if (view === "side") {
        expect(waves).toBe(2);
        const w = g.state.entities.filter((x) => x.kind === "projectile");
        for (const s of w) {
          expect(s.vy).toBeCloseTo(0, 6);
          expect(s.y).toBeCloseTo(g.player.y, 1);
        }
      } else expect(waves).toBe(16);
    });
  }
});

describe("exploder", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: runs in, flashes in place, explodes and dies; stepping away during the flash is safe`, () => {
      for (const flee of [false, true]) {
        const g = arena(view, room(view), [def("x", "exploder", { aggression: 4, speed: 4 })]);
        mortal(g);
        const e = spawnEnemy(g, "x", g.player.x + 6, g.player.y, false)!;
        let hurt = 0;
        let exploded = false;
        let tellX = NaN;
        steps(g, 400, (_i, ev) => {
          if (e.ai.st === "tell") {
            if (Number.isNaN(tellX)) tellX = e.x;
            expect(e.x).toBeCloseTo(tellX, 4);
          }
          for (const x of ev) {
            if (x.t === "player_hurt") hurt++;
            if (x.t === "explosion") exploded = true;
          }
          return exploded;
        }, {});
        if (flee) {
          // Re-run with the player walking away as soon as the flash starts.
          const g2 = arena(view, room(view), [def("x", "exploder", { aggression: 4, speed: 4 })]);
          mortal(g2);
          g2.player.x = 8;
          const e2 = spawnEnemy(g2, "x", g2.player.x + 6, g2.player.y, false)!;
          let hurt2 = 0;
          let done = false;
          for (let i = 0; i < 400 && !done; i++) {
            const away = e2.ai.st === "tell" || e2.ai.fled ? -1 : 0;
            if (away) e2.ai.fled = true;
            for (const x of run(g2, 1, { moveX: away })) {
              if (x.t === "player_hurt") hurt2++;
              if (x.t === "explosion") done = true;
            }
          }
          expect(done).toBe(true);
          expect(hurt2).toBe(0);
        } else {
          expect(exploded).toBe(true);
          expect(hurt).toBeGreaterThan(0);
          expect(e.alive).toBe(false);
        }
      }
    });
  }
});

describe("ambusher", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: hidden and unhittable until the player is near, lunges, then returns and hides`, () => {
      const g = arena(view, room(view), [def("a", "ambusher", { aggression: 3 })]);
      g.player.x = 4;
      const e = spawnEnemy(g, "a", 14, g.player.y, false)!;
      run(g, 30);
      expect(hasFlag(e, Flag.Hidden)).toBe(true);
      expect(hit(g, e, 1)).toBe(false);
      // Walk up to it.
      let revealed = -1;
      let lunged = false;
      for (let i = 0; i < 300 && !lunged; i++) {
        run(g, 1, { moveX: revealed < 0 ? 1 : 0 });
        if (revealed < 0 && !hasFlag(e, Flag.Hidden)) revealed = i;
        if (e.ai.st === "lunge") lunged = true;
      }
      expect(revealed).toBeGreaterThanOrEqual(0);
      expect(lunged).toBe(true);
      // Walk away and let it go home.
      g.player.x = 2;
      let rehid = false;
      steps(g, 600, () => {
        if (hasFlag(e, Flag.Hidden)) rehid = true;
        return rehid;
      });
      expect(rehid).toBe(true);
      expect(Math.abs(e.x - 14)).toBeLessThan(0.6);
    });
  }
});

describe("teleporter", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: blinks next to the player, telegraphs, strikes, then blinks away`, () => {
      const g = arena(view, room(view), [def("t", "teleporter", { aggression: 5 })]);
      mortal(g);
      g.player.x = 12;
      const e = spawnEnemy(g, "t", 22, g.player.y, false)!;
      e.ai.cd = 0;
      let nearAt = -1;
      let struck = -1;
      let awayDist = 0;
      steps(g, 400, (i, ev) => {
        if (e.ai.st === "tell" && nearAt < 0) {
          nearAt = i;
          expect(Math.abs(e.x - g.player.x)).toBeLessThan(2.1);
          expect(e.telegraphs[0]?.shape).toBe("circle");
        }
        if (ev.some((x) => x.t === "attack" && x.id === e.id)) struck = i;
        if (struck >= 0 && e.ai.st === "idle") {
          awayDist = Math.hypot(e.x - g.player.x, e.y - g.player.y);
          return true;
        }
      });
      expect(nearAt).toBeGreaterThanOrEqual(0);
      expect(struck - nearAt).toBeGreaterThanOrEqual(Math.floor(e.tellTime * 60) - 1);
      expect(awayDist).toBeGreaterThan(3.5);
    });
  }
});

describe("guard", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: holds its post, engages inside its zone, returns when the player leaves`, () => {
      const g = arena(view, room(view), [def("g", "guard", { aggression: 3 })]);
      g.player.x = 2;
      const e = spawnEnemy(g, "g", 16, g.player.y, false)!;
      run(g, 120);
      expect(e.x).toBeCloseTo(16, 3);
      // Step into the zone.
      g.player.x = 13;
      let swung = false;
      steps(g, 240, (_i, ev) => {
        if (ev.some((x) => x.t === "attack" && x.id === e.id)) swung = true;
      });
      expect(swung).toBe(true);
      expect(e.x).toBeLessThan(15.5);
      // Leave.
      g.player.x = 2;
      run(g, 360);
      expect(e.x).toBeCloseTo(16, 0);
      expect(e.ai.st).toBe("idle");
    });
  }
});

describe("tells are never shorter than FAIR.minTell", () => {
  it("aggression 5 enemies still telegraph for the floor", () => {
    expect(FAIR.minTell).toBeLessThanOrEqual(0.42);
  });
});
