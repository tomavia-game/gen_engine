import { describe, expect, it } from "vitest";
import { FAIR, SIM_BOSS_BODY } from "@gen/spec";
import type { Entity } from "../entity";
import { kill } from "../combat/damage";
import { rebalanceBosses, resetBoss } from "../boss/machine";
import { FEEL } from "../feel";
import { asciiWorld, run } from "../testing";
import { bareSpec, game, OPEN_TOP } from "../test-utils";

/** Issue #68: a boss listed as a dormant spawn in a wave region arrives when the last wave is cleared. */
describe("a boss after the waves", () => {
  /** The simulation version of the games setup() makes (withRule sets it; absent: version 1, every stored game). */
  let sim: number | undefined;
  function setup() {
    const spec = bareSpec("top", (s) => {
      if (sim !== undefined) s.meta.sim = sim;
      const r = s.regions.find((x) => x.id === "marsh_road")!;
      r.waves = { count: 2, seconds: 30 };
      r.enemies = [{ enemy: "mill_rat", weight: 1 }];
    });
    const w = asciiWorld({ view: "top", id: "marsh_road", map: OPEN_TOP, legend: {} });
    w.areas.marsh_road!.spawns.push(
      { uid: "w1_e1", kind: "enemy", ref: "marsh_slime", x: 4.5, y: 3.5, dormant: true },
      { uid: "w2_e2", kind: "enemy", ref: "ink_moth", x: 24.5, y: 8.5, dormant: true },
      { uid: "boss1", kind: "boss", ref: "the_unread", x: 20.5, y: 6.5, dormant: true },
    );
    const g = game(spec, w);
    g.d.pl.godMode = true;
    return g;
  }
  const alive = (g: ReturnType<typeof setup>, kind: string) => (g.state.entities as Entity[]).filter((e) => e.kind === kind && e.alive);

  it("is absent while the waves run and appears, with its intro, once the last wave is cleared", () => {
    const g = setup();
    for (let wave = 1; wave <= 2; wave++) {
      run(g, 240);
      expect(alive(g, "boss"), `wave ${wave}`).toEqual([]);
      for (const e of alive(g, "enemy")) kill(g, e, g.player.id);
    }
    run(g, 10);
    const [boss] = alive(g, "boss");
    expect(boss?.ref).toBe("the_unread");
    run(g, 30);
    expect(boss!.boss!.st).not.toBe("dormant");
  });

  it("is not there when the area loads", () => {
    const g = setup();
    // The boss spawn is not instantiated on area load while the waves are still to come.
    expect(alive(g, "boss")).toEqual([]);
  });

  it("does not hit a player standing on its spawn point until its intro has shown for FAIR.minTell (no contact, no knockback)", () => {
    const g = setup();
    run(g, 240);
    for (const e of alive(g, "enemy")) kill(g, e, g.player.id);
    run(g, 240);
    // The player stands where the boss will appear, and can be hurt, as the last wave dies.
    g.d.pl.godMode = false;
    g.player.x = 20.5;
    g.player.y = 6.5;
    g.player.vx = g.player.vy = 0;
    const hp0 = g.state.player.hp;
    for (const e of alive(g, "enemy")) kill(g, e, g.player.id);
    let boss: Entity | undefined;
    let checked = 0;
    for (let t = 0; t < 600; t++) {
      g.player.x = 20.5;
      g.player.y = 6.5;
      run(g, 1);
      boss ??= alive(g, "boss")[0];
      if (boss && boss.boss!.st !== "dormant" && boss.boss!.st !== "intro") break;
      if (boss && boss.boss!.st === "intro" && boss.boss!.t < FAIR.minTell) {
        expect(g.state.player.hp, `t ${boss.boss!.t}`).toBe(hp0);
        expect(Math.hypot(g.player.vx, g.player.vy)).toBeLessThan(0.01);
        checked++;
      }
    }
    expect(boss).toBeDefined();
    expect(checked).toBeGreaterThan(0);
  });

  /**
   * Both body rules, each by the simulation version of the game: `oldRule` (no meta.sim, every stored game) for the
   * premise that a fighting boss's body hurts on touch, `newRule` (meta.sim = SIM_BOSS_BODY) for the rule under which
   * a body at rest is harmless, since it shows no tell.
   */
  function withRule(on: boolean, fn: () => void): void {
    sim = on ? SIM_BOSS_BODY : undefined;
    try {
      fn();
    } finally {
      sim = undefined;
    }
  }
  const oldRule = (fn: () => void) => withRule(false, fn);
  /** The new premise: a game of simulation version 2. */
  const newRule = (fn: () => void) => () => withRule(true, fn);

  /** Clear both waves and run until the boss has appeared and finished its intro (st idle, no attack ended yet). */
  function afterIntro(g: ReturnType<typeof setup>): Entity {
    for (let wave = 1; wave <= 2; wave++) {
      run(g, 240);
      for (const e of alive(g, "enemy")) kill(g, e, g.player.id);
    }
    let boss: Entity | undefined;
    for (let t = 0; t < 600; t++) {
      run(g, 1);
      boss ??= alive(g, "boss")[0];
      if (boss && boss.boss!.st === "idle") break;
    }
    expect(boss?.boss!.st).toBe("idle");
    return boss!;
  }

  it("with bossCalm off and the old body rule, its touch hurts again right after the intro, before any attack has ended (review B1)", () => oldRule(() => {
    expect(FEEL.bossCalm).toBe(false);
    const g = setup();
    const boss = afterIntro(g);
    expect(boss.boss!.atk).toBe(-1);
    expect(boss.dmg).toBe(boss.boss!.contact);
    expect(boss.dmg).toBeGreaterThan(0);
    g.d.pl.godMode = false;
    const hp0 = g.state.player.hp;
    for (let t = 0; t < 20 && g.state.player.hp === hp0; t++) {
      g.player.x = boss.x;
      g.player.y = boss.y;
      run(g, 1);
    }
    expect(g.state.player.hp).toBeLessThan(hp0);
  }));

  it("with the body rule on (meta.sim 2), its touch does not hurt right after the intro", newRule(() => {
    const g = setup();
    const boss = afterIntro(g);
    expect(boss.boss!.atk).toBe(-1);
    expect(boss.dmg).toBe(0);
    expect(boss.boss!.contact).toBeGreaterThan(0);
    g.d.pl.godMode = false;
    const hp0 = g.state.player.hp;
    for (let t = 0; t < 20 && boss.boss!.st === "idle"; t++) {
      g.player.x = boss.x;
      g.player.y = boss.y;
      run(g, 1);
    }
    expect(g.state.player.hp).toBe(hp0);
  }));

  it("after a reset (the player died) it is harmless while dormant and through its second intro, and hurts after it under the old body rule", () => oldRule(() => {
    const g = setup();
    const boss = afterIntro(g);
    resetBoss(g);
    expect(boss.boss!.st).toBe("dormant");
    expect(boss.dmg).toBe(0);
    let sawIntro = false;
    for (let t = 0; t < 600 && boss.boss!.st !== "idle"; t++) {
      run(g, 1);
      if (boss.boss!.st === "intro") { sawIntro = true; expect(boss.dmg).toBe(0); }
      if (boss.boss!.st === "dormant") expect(boss.dmg).toBe(0);
    }
    expect(sawIntro).toBe(true);
    expect(boss.boss!.st).toBe("idle");
    expect(boss.dmg).toBe(boss.boss!.contact);
  }));

  it("with the body rule on, after a reset it stays harmless at rest after its second intro", newRule(() => {
    const g = setup();
    const boss = afterIntro(g);
    resetBoss(g);
    for (let t = 0; t < 600 && boss.boss!.st !== "idle"; t++) {
      run(g, 1);
      expect(boss.dmg).toBe(0);
    }
    expect(boss.boss!.st).toBe("idle");
    expect(boss.dmg).toBe(0);
  }));

  it("a boss injected at a later phase starts with that phase change, as when the fight reaches it (its touch worn under the old body rule)", () => oldRule(() => {
    const fresh = setup();
    fresh.inject({ bossPhase: { ref: "the_unread", phase: 1 } });
    const boss = alive(fresh, "boss")[0]!;
    expect(boss.boss!.phase).toBe(1);
    expect(boss.boss!.st).toBe("transition");
    for (let t = 0; t < 600 && boss.boss!.st === "transition"; t++) run(fresh, 1);
    expect(boss.boss!.st).toBe("idle");
    expect(boss.dmg).toBe(boss.boss!.contact);
    expect(boss.dmg).toBeGreaterThan(0);
  }));

  it("rebalanced while dormant, the boss wakes with the rebalanced contact (worn under the old body rule)", () => oldRule(() => {
    const g = setup();
    for (let wave = 1; wave <= 2; wave++) { run(g, 240); for (const e of alive(g, "enemy")) kill(g, e, g.player.id); }
    let boss: Entity | undefined;
    for (let t = 0; t < 60 && !boss; t++) { run(g, 1); boss = alive(g, "boss")[0]; }
    // Back to dormant (as after a death), then a heavier damage multiplier arrives.
    resetBoss(g);
    const before = boss!.boss!.contact;
    (g as unknown as { balance: Record<string, number> }).balance = { "the_unread.damage": 2 };
    rebalanceBosses(g);
    expect(boss!.dmg).toBe(0);
    expect(boss!.boss!.contact).toBeGreaterThan(before);
    for (let t = 0; t < 600 && boss!.boss!.st !== "idle"; t++) run(g, 1);
    expect(boss!.dmg).toBe(boss!.boss!.contact);
  }));

  it("with the body rule on, rebalanced while dormant, the contact a body attack would restore follows the multiplier while the body at rest stays harmless", newRule(() => {
    const g = setup();
    for (let wave = 1; wave <= 2; wave++) { run(g, 240); for (const e of alive(g, "enemy")) kill(g, e, g.player.id); }
    let boss: Entity | undefined;
    for (let t = 0; t < 60 && !boss; t++) { run(g, 1); boss = alive(g, "boss")[0]; }
    resetBoss(g);
    const before = boss!.boss!.contact;
    (g as unknown as { balance: Record<string, number> }).balance = { "the_unread.damage": 2 };
    rebalanceBosses(g);
    expect(boss!.boss!.contact).toBeGreaterThan(before);
    for (let t = 0; t < 600 && boss!.boss!.st !== "idle"; t++) run(g, 1);
    expect(boss!.boss!.st).toBe("idle");
    expect(boss!.dmg).toBe(0);
  }));
});
