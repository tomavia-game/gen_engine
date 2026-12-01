/** Defining behaviour of the group archetypes (spawner, splitter, swarm, healer), determinism and coverage. */
import { describe, expect, it } from "vitest";
import { ENEMY_ARCHETYPES, Flag } from "@gen/spec";
import { damage, kill } from "../combat/damage";
import type { Entity } from "../entity";
import { spawnEnemy } from "../spawn";
import { run, stateHash } from "../testing";
import { arena, byRef, def, room, steps } from "./test-arena";
import { ARCHETYPES } from "./registry";
import { spawnerCap } from "./archetypes/spawner";
import { SPLIT_CAP } from "./archetypes/splitter";
import { KEEP_AWAY } from "./archetypes/healer";

describe("spawner", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: telegraphs a spot, then its minion appears there; never more than its cap alive`, () => {
      const g = arena(view, room(view), [def("n", "spawner", { power: 2, aggression: 5, minion: "m" }), def("m", "walker")]);
      const e = spawnEnemy(g, "n", g.player.x + 6, g.player.y, false)!;
      e.ai.cd = 0;
      g.drainEvents();
      const cap = spawnerCap(2);
      let mark: { x: number; y: number } | null = null;
      let first: { x: number } | null = null;
      let maxAlive = 0;
      steps(g, 1200, (_i, ev) => {
        const tg = e.telegraphs[0];
        if (tg && !first) mark = { x: tg.x, y: tg.y };
        for (const x of ev) if (x.t === "spawn" && x.ref === "m" && !first) first = { x: x.x };
        maxAlive = Math.max(maxAlive, byRef(g, "m").length);
      });
      expect(first).not.toBeNull();
      expect(Math.abs(first!.x - mark!.x)).toBeLessThan(0.6);
      expect(maxAlive).toBe(cap);
      // Kill one: it replaces it.
      kill(g, byRef(g, "m")[0]!, g.player.id);
      run(g, 400);
      expect(byRef(g, "m").length).toBe(cap);
    });
  }

  it("a spawner without a valid minion never spawns", () => {
    const g = arena("top", room("top"), [def("n", "spawner", { aggression: 5, minion: "" })]);
    const e = spawnEnemy(g, "n", g.player.x + 4, g.player.y, false)!;
    e.ai.cd = 0;
    g.drainEvents();
    expect(run(g, 600).some((x) => x.t === "spawn")).toBe(false);
  });
});

describe("splitter", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: leaves its minions when killed`, () => {
      const g = arena(view, room(view), [def("s", "splitter", { toughness: 2, minion: "bit" }), def("bit", "chaser", { toughness: 1 })]);
      const e = spawnEnemy(g, "s", g.player.x + 8, g.player.y, false)!;
      run(g, 10);
      kill(g, e, g.player.id);
      expect(byRef(g, "bit").length).toBe(2);
      for (const b of byRef(g, "bit")) expect(Math.abs(b.x - e.x)).toBeLessThan(1.5);
      run(g, 60);
      expect(byRef(g, "bit").length).toBe(2);
    });

    it(`${view}: with no minion it splits into smaller copies that do not split again`, () => {
      const g = arena(view, room(view), [def("s", "splitter", { toughness: 4 })]);
      const e = spawnEnemy(g, "s", g.player.x + 8, g.player.y, false)!;
      kill(g, e, g.player.id);
      const kids = byRef(g, "s");
      expect(kids.length).toBe(3);
      for (const k of kids) {
        expect(k.w).toBeLessThan(e.w);
        expect(k.maxHp).toBeLessThan(e.maxHp);
      }
      for (const k of kids) kill(g, k, g.player.id);
      expect(byRef(g, "s").length).toBe(0);
    });
  }

  it("chains of splitters stop at the live cap", () => {
    const g = arena("top", room("top"), [def("s", "splitter", { toughness: 4, minion: "s2" }), def("s2", "splitter", { toughness: 4, minion: "s3" }), def("s3", "chaser")]);
    for (let i = 0; i < 6; i++) kill(g, spawnEnemy(g, "s", 10 + i, 5, false)!, g.player.id);
    expect((g.state.entities as Entity[]).filter((x) => x.kind === "enemy" && x.alive && x.ai.gen).length).toBeLessThanOrEqual(SPLIT_CAP);
  });
});

describe("swarm", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: a placed swarm arrives as a flock that chases together without stacking`, () => {
      const g = arena(view, room(view), [def("w", "swarm", { flying: true, aggression: 5, speed: 3 }), def("ref", "walker", { flying: true })]);
      const e = spawnEnemy(g, "w", g.player.x + 8, view === "side" ? g.player.y - 2 : g.player.y, false)!;
      e.uid = "w0";
      run(g, 5);
      const flock = byRef(g, "w");
      expect(flock.length).toBe(4);
      expect(e.maxHp).toBeLessThan(spawnEnemy(g, "ref", 1, 1, true)!.maxHp * 0.6);
      let minPair = 99;
      steps(g, 300, (i) => {
        if (i < 120) return;
        const f = byRef(g, "w");
        for (let a = 0; a < f.length; a++)
          for (let b = a + 1; b < f.length; b++) minPair = Math.min(minPair, Math.hypot(f[a]!.x - f[b]!.x, f[a]!.y - f[b]!.y));
      });
      expect(minPair).toBeGreaterThan(0.3);
      for (const m of byRef(g, "w")) expect(Math.hypot(m.x - g.player.x, m.y - g.player.y)).toBeLessThan(4);
    });
  }

  it("a summoned swarm unit (no spawn uid) arrives alone", () => {
    const g = arena("top", room("top"), [def("w", "swarm", { flying: true })]);
    spawnEnemy(g, "w", 10, 5, true);
    run(g, 60);
    expect(byRef(g, "w").length).toBe(1);
  });
});

describe("healer", () => {
  for (const view of ["side", "top"] as const) {
    it(`${view}: raises a wounded neighbour's health and keeps away from the player`, () => {
      const g = arena(view, room(view), [def("h", "healer", { aggression: 5 }), def("t", "walker", { toughness: 4 })]);
      const h = spawnEnemy(g, "h", 16, g.player.y, false)!;
      const t = spawnEnemy(g, "t", 18, g.player.y, false)!;
      t.ai.speed = 0;
      t.hp = Math.round(t.maxHp / 2);
      const before = t.hp;
      let healed = false;
      steps(g, 300, (_i, ev) => {
        if (ev.some((x) => x.t === "attack" && x.id === h.id && x.kind === "heal")) healed = true;
        return healed;
      });
      expect(healed).toBe(true);
      expect(t.hp).toBeGreaterThan(before);
      // The player walks at it: it backs off.
      g.player.x = h.x - 3;
      run(g, 60);
      expect(Math.abs(h.x - g.player.x)).toBeGreaterThan(KEEP_AWAY - 1);
      expect(damage(g, h, 1, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 })).toBe(true);
    });
  }
});

describe("determinism", () => {
  it("replaying the same inputs over every archetype gives the same state", () => {
    const ids = Object.keys(ENEMY_ARCHETYPES);
    const make = () => {
      const defs = ids.map((a) => def(`e_${a}`, a, { aggression: 4, minion: a === "spawner" || a === "splitter" ? "e_walker" : "", flying: a === "swarm" }));
      const g = arena("top", room("top"), defs);
      ids.forEach((a, i) => {
        const e = spawnEnemy(g, `e_${a}`, 3 + (i % 9) * 3, 2 + Math.floor(i / 9) * 5, false);
        if (e) e.uid = `u${i}`;
      });
      return g;
    };
    const a = make();
    const b = make();
    for (let t = 0; t < 600; t++) {
      const f = { moveX: Math.sin(t / 25), moveY: Math.cos(t / 31) };
      run(a, 1, f);
      run(b, 1, f);
    }
    expect(stateHash(a)).toBe(stateHash(b));
    // Save, load into the copy, and continue identically.
    b.load(a.save());
    for (let t = 0; t < 300; t++) {
      run(a, 1, { moveX: 1 });
      run(b, 1, { moveX: 1 });
    }
    expect(stateHash(a)).toBe(stateHash(b));
    void Flag;
  });
});

describe("coverage", () => {
  it("every ENEMY_ARCHETYPES id is registered", () => {
    for (const id of Object.keys(ENEMY_ARCHETYPES)) expect(ARCHETYPES[id], id).toBeDefined();
  });
});
