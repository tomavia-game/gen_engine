/** Pattern-specific guarantees: shapes, FAIR floors, shield, enrage, movement and coverage. */
import { describe, expect, it } from "vitest";
import { BOSS_MOVEMENT, BOSS_PATTERNS, ENEMY_ARCHETYPES, FAIR, Flag, SIDE, TOP, t5 } from "@gen/spec";
import type { Entity } from "../entity";
import { hasFlag } from "../entity";
import { damage } from "../combat/damage";
import { run } from "../testing";
import { atk, bossFight, clearAdds } from "./dodge-kit";
import { BOSS_PATTERN_IMPLS } from "./registry";
import { BOSS_MOVES } from "./movement";
import { ARCHETYPES } from "../ai/registry";
import { SHIELD_MAX } from "./patterns/shield_phase";
import { resetBoss } from "./machine";
import { gapAngle, gapRadius, RING_PELLET_R } from "./patterns/ring";
import { WALL_R } from "./patterns/wall";
import { ENRAGE_SPEED } from "./patterns/enrage";
import { angDiff } from "../math";

const one = (id: string, extra = {}) => [{ untilHpPct: 0, attacks: [atk(id, extra)], bark: "" }];
const views = ["side", "top"] as const;
const shots = (g: ReturnType<typeof bossFight>["g"]) => (g.state.entities as Entity[]).filter((e) => e.kind === "projectile" && e.alive);
const hit = (g: ReturnType<typeof bossFight>["g"], b: Entity) => damage(g, b, 10, { source: g.player.id, element: "none", kb: 0, dirX: 1, dirY: 0 });

/** Run until the boss emits its first attack's telegraphs; returns their shapes. */
function firstTellShapes(id: string, view: "side" | "top", extra = {}): string[] {
  const { g, boss } = bossFight(view, one(id, extra));
  for (let i = 0; i < 400; i++) {
    run(g, 1);
    if (boss.boss!.st === "attack" && boss.telegraphs.length) return boss.telegraphs.map((t) => t.shape);
  }
  return [];
}

describe("telegraph shapes match where damage lands", () => {
  const want: Record<string, Record<string, string[]>> = {
    slam: { side: ["circle", "line"], top: ["circle", "ring"] },
    ring: { side: ["ring"], top: ["ring"] },
    spiral: { side: ["line"], top: ["line"] },
    aimed_burst: { side: ["line"], top: ["line"] },
    rain: { side: ["rect"], top: ["circle"] },
    laser_sweep: { side: ["line"], top: ["cone"] },
    leap: { side: ["circle"], top: ["circle"] },
    wall: { side: ["line"], top: ["line"] },
    spikes: { side: ["rect"], top: ["rect"] },
    shield_phase: { side: ["circle"], top: ["circle"] },
    bomb_lob: { side: ["circle"], top: ["circle"] },
    sweep_melee: { side: ["cone"], top: ["cone"] },
    dash_combo: { side: ["line"], top: ["line"] },
    summon: { side: ["circle"], top: ["circle"] },
  };
  for (const view of views) {
    for (const [id, w] of Object.entries(want)) {
      it(`${view}: ${id}`, () => {
        const got = new Set(firstTellShapes(id, view, id === "summon" ? { minion: "minion" } : {}));
        for (const s of w[view]!) expect(got.has(s), `${id} ${view} lacks a ${s} telegraph`).toBe(true);
      });
    }
  }

  it("teleport_strike tells a circle around itself after reappearing", () => {
    for (const view of views) {
      const { g, boss } = bossFight(view, one("teleport_strike"));
      let shape = "";
      for (let i = 0; i < 400 && !shape; i++) {
        run(g, 1);
        if (boss.telegraphs[0]) shape = boss.telegraphs[0].shape;
      }
      expect(shape).toBe("circle");
    }
  });
});

describe("FAIR floors", () => {
  for (const view of views) {
    it(`${view}: every pattern tells for at least FAIR.minTell and recovers for FAIR.minRecovery`, () => {
      for (const id of Object.keys(BOSS_PATTERNS)) {
        if (id === "enrage") continue;
        const { g, boss } = bossFight(view, one(id, { speed: 5, power: 5, minion: id === "summon" ? "minion" : "" }));
        let attackEnd = -1;
        let prev = boss.boss!.st;
        for (let i = 0; i < 1200; i++) {
          if (i % 300 === 299) clearAdds(g, boss);
          run(g, 1);
          const st = boss.boss!.st;
          for (const tg of boss.telegraphs as (typeof boss.telegraphs[number] & { mark?: boolean })[]) if (!tg.mark) expect(tg.dur, id).toBeGreaterThanOrEqual(FAIR.minTell - 1e-9);
          if (prev === "attack" && st === "idle") attackEnd = i;
          if (prev === "idle" && st === "attack" && attackEnd >= 0) expect(i - attackEnd, `${id} recovery`).toBeGreaterThanOrEqual(Math.floor(FAIR.minRecovery * 60));
          prev = st;
        }
      }
    });

    it(`${view}: boss projectiles never exceed the FAIR speed ratio`, () => {
      const cap = (view === "side" ? t5(SIDE.runSpeed, 3) : t5(TOP.moveSpeed, 3)) * FAIR.maxProjectileSpeedRatio;
      for (const id of ["slam", "ring", "spiral", "aimed_burst", "rain", "wall", "bomb_lob", "fan"]) {
        const { g } = bossFight(view, one(id, { speed: 5, power: 5 }));
        let max = 0;
        for (let i = 0; i < 600; i++) {
          for (const e of run(g, 1)) {
            if (e.t !== "shoot") continue;
            const s = g.get(e.id);
            if (s) max = Math.max(max, Math.hypot(s.vx, s.vy));
          }
        }
        expect(max, id).toBeGreaterThan(0);
        expect(max, id).toBeLessThanOrEqual(cap * (g.spec.player.speed === 3 ? 1 : 2) + 1e-6);
      }
    });
  }

  it("ring gaps are at least FAIR.minGapBodies player-widths wide", () => {
    for (const view of views) {
      const { g, boss } = bossFight(view, one("ring", { power: 5 }));
      let burst: Entity[] = [];
      for (let i = 0; i < 400 && !burst.length; i++) {
        const ev = run(g, 1);
        if (ev.some((e) => e.t === "shoot")) burst = shots(g);
      }
      const cx = boss.x;
      const cy = view === "side" ? boss.y - boss.h / 2 : boss.y;
      const angs = burst.map((s) => Math.atan2((view === "side" ? s.y - s.proj!.r : s.y) - cy, s.x - cx)).sort((a, b) => a - b);
      let widest = 0;
      for (let i = 0; i < angs.length; i++) widest = Math.max(widest, (angs[(i + 1) % angs.length]! - angs[i]! + 2 * Math.PI) % (2 * Math.PI));
      const pw = view === "side" ? SIDE.bodyW : TOP.bodyW;
      expect(widest * gapRadius(boss) - 2 * RING_PELLET_R).toBeGreaterThanOrEqual(FAIR.minGapBodies * pw - 1e-6);
      expect(gapAngle(g, boss)).toBeGreaterThan(0);
      void angDiff;
    }
  });

  it("wall gaps are at least FAIR.minGapBodies player-widths wide", () => {
    for (const view of views) {
      const { g } = bossFight(view, one("wall", { power: 5 }));
      let wall: Entity[] = [];
      for (let i = 0; i < 400 && !wall.length; i++) if (run(g, 1).some((e) => e.t === "shoot")) wall = shots(g);
      expect(wall.length).toBeGreaterThan(5);
      const along = (s: Entity) => (Math.abs(s.vx) > Math.abs(s.vy) ? (view === "side" ? s.y - s.proj!.r : s.y) : s.x);
      const xs = wall.map(along).sort((a, b) => a - b);
      let widest = 0;
      for (let i = 1; i < xs.length; i++) widest = Math.max(widest, xs[i]! - xs[i - 1]! - 2 * WALL_R);
      // In side view a gap may also be the open band above the floor below the lowest pellet.
      if (view === "side") widest = Math.max(widest, g.player.y - (xs[xs.length - 1]! + WALL_R));
      const pw = view === "side" ? SIDE.bodyW : TOP.bodyW;
      expect(widest).toBeGreaterThanOrEqual(FAIR.minGapBodies * pw - 1e-6);
    }
  });

  it("a boss's damage multiplier (auto-balance) also scales the minions it summons", () => {
    const dmgOf = (mul: number) => {
      const probe = bossFight("top", one("summon", { power: 5, minion: "minion" }));
      const key = `${probe.boss.ref}.damage`;
      const { g, boss } = bossFight("top", one("summon", { power: 5, minion: "minion" }), mul === 1 ? {} : { balance: { [key]: mul } });
      for (let i = 0; i < 1500; i++) {
        run(g, 1);
        const m = (g.state.entities as Entity[]).find((e) => e.kind === "enemy" && e.alive && e.ai.boss === boss.id);
        if (m) return m.dmg;
      }
      return -1;
    };
    const full = dmgOf(1);
    expect(full).toBeGreaterThan(1);
    expect(dmgOf(0.5)).toBe(Math.max(1, Math.round(full * 0.5)));
  });

  it("a save loaded under other balance multipliers gives the boss that game's health, keeping its fraction", () => {
    const a = bossFight("top", one("summon", { power: 2, minion: "minion" }));
    for (let i = 0; i < 200 && !a.g.state.boss; i++) run(a.g, 1);
    a.boss.hp = Math.round(a.boss.maxHp * 0.8);
    const full = a.boss.maxHp;
    const saved = a.g.save();
    const b = bossFight("top", one("summon", { power: 2, minion: "minion" }), { balance: { [`${a.boss.ref}.hp`]: 0.5 } });
    b.g.load(saved);
    const boss = (b.g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
    expect(boss.maxHp).toBe(Math.round(full * 0.5));
    expect(boss.hp).toBe(Math.round(full * 0.8 * 0.5));
    // The same multipliers change nothing.
    const c = bossFight("top", one("summon", { power: 2, minion: "minion" }));
    c.g.load(saved);
    expect((c.g.state.entities as Entity[]).find((e) => e.kind === "boss")!.maxHp).toBe(full);
  });

  it("summon never exceeds FAIR.maxMinions", () => {
    for (const view of views) {
      const { g, boss } = bossFight(view, one("summon", { power: 5, minion: "minion" }));
      let max = 0;
      for (let i = 0; i < 1500; i++) {
        run(g, 1);
        max = Math.max(max, (g.state.entities as Entity[]).filter((e) => e.kind === "enemy" && e.alive && e.ai.boss === boss.id).length);
      }
      expect(max).toBe(FAIR.maxMinions);
    }
  });
});

describe("shield_phase", () => {
  for (const view of views) {
    it(`${view}: invulnerable while pylons stand, vulnerable once they fall`, () => {
      const { g, boss } = bossFight(view, one("shield_phase"));
      let up = false;
      for (let i = 0; i < 400 && !up; i++) {
        run(g, 1);
        up = !!boss.boss!.shield;
      }
      expect(up).toBe(true);
      run(g, 2);
      expect(hasFlag(boss, Flag.Shielded)).toBe(true);
      expect(hit(g, boss)).toBe(false);
      const pylons = (g.state.entities as Entity[]).filter((e) => e.kind === "object" && e.variant === "pylon" && e.alive);
      expect(pylons.length).toBeGreaterThanOrEqual(2);
      // Pylons are hittable by the player.
      for (const p of pylons) while (p.alive) damage(g, p, 50, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
      run(g, 20);
      expect(boss.boss!.shield).toBeFalsy();
      expect(hit(g, boss)).toBe(true);
    });

    it(`${view}: pylons never stand inside a wall, and the player can shoot every one`, () => {
      const { g, boss } = bossFight(view, one("shield_phase"));
      const a = boss.boss!.arena ?? { x: 0, y: 0, w: g.area.w, h: g.area.h };
      // Pillars (2 x 2) over every spot of the pylon ring, so the plain ring would bury them.
      for (let k = 0; k < 3; k++) {
        let x: number;
        let y: number;
        if (view === "side") {
          x = a.x + (a.w * (k + 1)) / 3;
          y = a.y + a.h - 2;
        } else {
          const ang = (k / 2) * Math.PI * 2 + Math.PI / 4;
          const r = Math.min(a.w, a.h) * 0.35;
          x = a.x + a.w / 2 + Math.cos(ang) * r;
          y = a.y + a.h / 2 + Math.sin(ang) * r;
        }
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1]]) g.grid.set(Math.floor(x) + dx!, Math.floor(y) + dy!, 1);
      }
      for (let i = 0; i < 400 && !boss.boss!.shield; i++) run(g, 1);
      expect(boss.boss!.shield).toBeTruthy();
      const pylons = (g.state.entities as Entity[]).filter((e) => e.kind === "object" && e.variant === "pylon" && e.alive);
      expect(pylons.length).toBeGreaterThanOrEqual(2);
      for (const p of pylons) {
        const cy = view === "side" ? p.y - 0.5 : p.y;
        expect(g.grid.at(Math.floor(p.x), Math.floor(cy)), `pylon at ${p.x},${p.y}`).not.toBe(1);
        if (view === "top") expect(g.grid.los(g.player.x, g.player.y, p.x, p.y, 1 | 2 | 4), `pylon at ${p.x},${p.y} in sight`).toBe(true);
      }
    });

    it(`${view}: while the shield is up the guide says what breaks it and points at a pylon (#136)`, () => {
      const { g, boss } = bossFight(view, one("shield_phase"));
      for (let i = 0; i < 400 && !boss.boss!.shield; i++) run(g, 1);
      expect(boss.boss!.shield).toBeTruthy();
      run(g, 2);
      expect(g.state.guide?.instruction).toMatch(/^Break the glowing pylons to drop .+'s shield, then strike\.$/);
      const pylons = (g.state.entities as Entity[]).filter((e) => e.kind === "object" && e.variant === "pylon" && e.alive);
      expect(pylons.map((p) => p.id)).toContain(g.state.guide?.target?.entity);
      for (const p of pylons) while (p.alive) damage(g, p, 50, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
      run(g, 20);
      expect(g.state.guide?.instruction ?? "").not.toMatch(/shield/);
    });

    it(`${view}: a fight reset (player died) drops the shield and its pylons`, () => {
      const { g, boss } = bossFight(view, one("shield_phase"));
      for (let i = 0; i < 400 && !boss.boss!.shield; i++) run(g, 1);
      expect(boss.boss!.shield).toBeTruthy();
      resetBoss(g);
      expect(boss.boss!.shield).toBeFalsy();
      expect(hasFlag(boss, Flag.Shielded)).toBe(false);
      run(g, 1);
      expect((g.state.entities as Entity[]).some((e) => e.kind === "object" && e.variant === "pylon" && e.alive)).toBe(false);
    });

    it(`${view}: the shield gives out by itself after SHIELD_MAX seconds`, () => {
      const { g, boss } = bossFight(view, one("shield_phase"));
      for (let i = 0; i < 400 && !boss.boss!.shield; i++) run(g, 1);
      expect(boss.boss!.shield).toBeTruthy();
      run(g, Math.ceil(SHIELD_MAX * 60) + 30);
      // It may have raised a new shield since; the first one must be gone and the boss hittable between shields.
      let open = false;
      for (let i = 0; i < 600 && !open; i++) {
        run(g, 1);
        open = !boss.boss!.invuln;
      }
      expect(open).toBe(true);
    });

    it(`${view}: with a minion named, its minions are the shield`, () => {
      const { g, boss } = bossFight(view, one("shield_phase", { minion: "minion" }));
      for (let i = 0; i < 400 && !boss.boss!.shield; i++) run(g, 1);
      expect(boss.boss!.shield.ids.every((id: number) => g.get(id)?.kind === "enemy")).toBe(true);
      clearAdds(g, boss);
      run(g, 20); // kills cause a short hit-stop
      expect(boss.boss!.invuln).toBe(false);
    });
  }
});

describe("enrage", () => {
  it("is passive: never in the rotation, speeds the boss up, and shortens recovery within the floors", () => {
    for (const view of views) {
      const { g, boss } = bossFight(view, [{ untilHpPct: 0, attacks: [atk("enrage"), atk("fan")], bark: "" }]);
      run(g, 5);
      expect(boss.boss!.enraged).toBe(true);
      expect(boss.speedMul).toBeCloseTo(ENRAGE_SPEED, 6);
      expect(hasFlag(boss, Flag.Enraged)).toBe(true);
      let entered = 0;
      for (let i = 0; i < 900; i++) {
        run(g, 1);
        if (boss.boss!.st === "attack") expect(BOSS_PATTERN_IMPLS[g.spec.bosses[0]!.phases[0]!.attacks[boss.boss!.atk]!.pattern]!.passive).toBeFalsy();
        if (boss.boss!.st === "attack") entered++;
      }
      expect(entered).toBeGreaterThan(0);
    }
  });

  it("ends with its phase", () => {
    const { g, boss } = bossFight("top", [
      { untilHpPct: 50, attacks: [atk("enrage"), atk("fan")], bark: "" },
      { untilHpPct: 0, attacks: [atk("fan")], bark: "" },
    ]);
    run(g, 120);
    expect(boss.boss!.enraged).toBe(true);
    damage(g, boss, boss.maxHp * 0.6, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    expect(boss.boss!.enraged).toBe(false);
    expect(boss.speedMul).toBe(1);
  });
});

describe("movement", () => {
  const trace = (view: "side" | "top", movement: string, flying = false) => {
    const { g, boss } = bossFight(view, one("fan", { speed: 1 }), { movement, flying });
    // Long recovery between attacks: watch the movement only.
    const pts: [number, number][] = [];
    for (let i = 0; i < 600; i++) {
      run(g, 1);
      if (boss.boss!.st === "idle") pts.push([boss.x, boss.y]);
    }
    return { g, boss, pts };
  };
  for (const view of views) {
    it(`${view}: stalk closes in, stationary holds, flee keeps away`, () => {
      const s = trace(view, "stalk");
      expect(Math.abs(s.boss.x - s.g.player.x)).toBeLessThan(6);
      const st = trace(view, "stationary");
      for (const [x] of st.pts) expect(x).toBeCloseTo(17.5, 3);
      const f = trace(view, "flee");
      expect(Math.abs(f.boss.x - f.g.player.x)).toBeGreaterThan(6);
    });

    it(`${view}: hover, orbit and patrol move around the arena`, () => {
      for (const m of ["hover", "orbit", "patrol"]) {
        const t = trace(view, m, m !== "patrol");
        const xs = t.pts.map((p) => p[0]);
        expect(Math.max(...xs) - Math.min(...xs), m).toBeGreaterThan(1.5);
        const a = t.boss.boss!.arena!;
        for (const [x] of t.pts) {
          expect(x).toBeGreaterThanOrEqual(a.x);
          expect(x).toBeLessThanOrEqual(a.x + a.w);
        }
      }
    });
  }
});

describe("coverage", () => {
  it("every ENEMY_ARCHETYPES, BOSS_PATTERNS and BOSS_MOVEMENT id is registered", () => {
    for (const id of Object.keys(ENEMY_ARCHETYPES)) expect(ARCHETYPES[id], id).toBeDefined();
    for (const id of Object.keys(BOSS_PATTERNS)) expect(BOSS_PATTERN_IMPLS[id], id).toBeDefined();
    for (const id of Object.keys(BOSS_MOVEMENT)) expect(BOSS_MOVES[id], id).toBeDefined();
  });
});
