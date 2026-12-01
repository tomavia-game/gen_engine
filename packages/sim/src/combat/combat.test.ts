import { describe, expect, it } from "vitest";
import { Button, Flag, SIDE, type GameSpec, type SimEvent, type Weapon } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { spawnEnemy } from "../spawn";
import { run } from "../testing";
import { bareSpec, FLAT_SIDE, game, OPEN_TOP, world } from "../test-utils";
import { WEAPON_IMPLS } from "./weapons";

function weapon(kind: Weapon["kind"], o: Partial<Weapon> = {}): Weapon {
  return { id: "w_test", name: "Test", kind, damage: 3, speed: 3, range: 3, knockback: 2, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false, ...o };
}

/** A game with one test weapon in the primary slot and frozen target dummies at the given offsets. */
function setup(view: "side" | "top", w: Weapon, dummies: [number, number][], mut?: (s: GameSpec) => void): { g: Game; d: Entity[] } {
  const spec = bareSpec(view, (s) => {
    s.weapons.push(w);
    s.player.primary = w.id;
    s.player.secondary = "";
    s.player.special = "";
    s.player.aim = "facing";
    s.player.abilities = ["dash"];
    s.enemies.push({ id: "dummy", name: "Dummy", archetype: "walker", look: { tags: "x" }, toughness: 5, speed: 1, power: 1, aggression: 1, element: "none", flying: view === "side" ? false : false, minion: "", drops: [], behavior: "" });
    mut?.(s);
  });
  const g = game(spec, world({ map: view === "side" ? FLAT_SIDE : OPEN_TOP }, view));
  run(g, 2);
  const d = dummies.map(([dx, dy]) => {
    const e = spawnEnemy(g, "dummy", g.player.x + dx, g.player.y + dy, false)!;
    e.ai.speed = 0;
    e.dmg = 0;
    return e;
  });
  return { g, d };
}

const hits = (ev: SimEvent[], id?: number) => ev.filter((e) => e.t === "hit" && (id === undefined || e.target === id));

describe("weapon kinds", () => {
  it("melee_swing hits in front, chains a 3-hit combo, and lunges", () => {
    const { g, d } = setup("side", weapon("melee_swing", { count: 3 }), [[1.3, 0]]);
    const x0 = g.player.x;
    const ev: SimEvent[] = [];
    for (let i = 0; i < 3; i++) {
      ev.push(...run(g, 1, { buttons: Button.Attack }));
      ev.push(...run(g, 14));
    }
    const combos = ev.filter((e) => e.t === "attack").map((e) => (e as { combo: number }).combo);
    expect(combos).toEqual([1, 2, 3]);
    expect(hits(ev, d[0]!.id).length).toBe(3);
    expect(g.player.x).toBeGreaterThan(x0);
  });

  it("regional melee stays tap-only: holding Attack swings once (combos are timed presses)", () => {
    const { g } = setup("top", weapon("melee_swing", { count: 3 }), [[1.3, 0]]);
    const ev = run(g, 120, { buttons: Button.Attack });
    expect(ev.filter((e) => e.t === "attack")).toHaveLength(1);
  });

  it("melee_swing in top view uses a wide arc (hits a target 50 degrees off-axis)", () => {
    const { g, d } = setup("top", weapon("melee_swing"), [[1.1, 1.3]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 15));
    expect(hits(ev, d[0]!.id).length).toBe(1);
  });

  it("a press during the cooldown is buffered and still fires", () => {
    const { g } = setup("side", weapon("melee_swing", { count: 1, speed: 1 }), [[5, 0]]);
    run(g, 1, { buttons: Button.Attack });
    run(g, 34);
    // Press 7 ticks before the cooldown ends.
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 15));
    expect(ev.filter((e) => e.t === "attack").length).toBe(1);
  });

  it("melee_thrust reaches farther than the swing", () => {
    const { g, d } = setup("side", weapon("melee_thrust"), [[2.6, 0]]);
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 15));
    expect(hits(ev, d[0]!.id).length).toBe(1);
  });

  it("melee_spin hits behind", () => {
    const { g, d } = setup("top", weapon("melee_spin"), [[-1.2, 0]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 15));
    expect(hits(ev, d[0]!.id).length).toBe(1);
  });

  it("ranged_shot fires count projectiles across the spread", () => {
    const { g } = setup("top", weapon("ranged_shot", { count: 3, spread: 40 }), []);
    const ev = run(g, 1, { buttons: Button.Attack });
    const shots = ev.filter((e) => e.t === "shoot") as { dir: number }[];
    expect(shots.length).toBe(3);
    expect(shots[2]!.dir - shots[0]!.dir).toBeCloseTo((40 * Math.PI) / 180, 5);
  });

  it("pierce passes through targets", () => {
    const { g, d } = setup("top", weapon("ranged_shot", { pierce: 1 }), [[2, 0], [4, 0]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 40));
    expect(hits(ev, d[0]!.id).length).toBe(1);
    expect(hits(ev, d[1]!.id).length).toBe(1);
  });

  it("without pierce, the first target stops the shot", () => {
    const { g, d } = setup("top", weapon("ranged_shot"), [[2, 0], [4, 0]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 40));
    expect(hits(ev, d[1]!.id).length).toBe(0);
  });

  it("bounce reflects off walls", () => {
    const { g } = setup("top", weapon("ranged_shot", { bounce: 2, range: 5 }), []);
    g.player.x = 25;
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 60));
    expect(ev.some((e) => e.t === "move_fx" && e.fx === "bounce")).toBe(true);
  });

  it("homing curves toward an off-axis target", () => {
    const { g, d } = setup("top", weapon("ranged_shot", { homing: true, range: 5 }), [[5, 2.2]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 60));
    expect(hits(ev, d[0]!.id).length).toBe(1);
  });

  it("arc shots fall under gravity in side view", () => {
    const { g } = setup("side", weapon("ranged_shot", { arc: true }), []);
    run(g, 1, { buttons: Button.Attack });
    const p = g.state.entities.find((e) => e.kind === "projectile")!;
    const vy0 = p.vy;
    run(g, 10);
    expect(p.vy).toBeGreaterThan(vy0);
  });

  it("ranged_charge hits harder after charging", () => {
    const a = setup("top", weapon("ranged_charge"), [[3, 0]]);
    a.g.player.dir = 0;
    const tapEv = run(a.g, 1, { buttons: Button.Attack }).concat(run(a.g, 30));
    const b = setup("top", weapon("ranged_charge"), [[3, 0]]);
    b.g.player.dir = 0;
    const chEv = run(b.g, 70, { buttons: Button.Attack }).concat(run(b.g, 30));
    const d1 = (hits(tapEv)[0] as { dmg: number }).dmg;
    const d2 = (hits(chEv)[0] as { dmg: number }).dmg;
    expect(d2).toBeGreaterThan(d1 * 2);
  });

  it("thrown_bomb explodes after its fuse and damages in an area", () => {
    for (const view of ["side", "top"] as const) {
      const { g, d } = setup(view, weapon("thrown_bomb", { element: "fire" }), [[4, 0]]);
      g.player.dir = 0;
      const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 90));
      expect(ev.some((e) => e.t === "explosion")).toBe(true);
      expect(hits(ev, d[0]!.id).length).toBeGreaterThan(0);
    }
  });

  it("boomerang hits going out and coming back", () => {
    const { g, d } = setup("top", weapon("boomerang"), [[3, 0]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 120));
    expect(hits(ev, d[0]!.id).length).toBe(2);
    expect(g.state.entities.some((e) => e.kind === "projectile")).toBe(false);
  });

  it("orbit damages adjacent enemies without a button", () => {
    const { g, d } = setup("top", weapon("orbit", { count: 2 }), [[1.6, 0]]);
    const ev = run(g, 120);
    expect(hits(ev, d[0]!.id).length).toBeGreaterThan(1);
  });

  it("aura pulses damage around the player", () => {
    const { g, d } = setup("side", weapon("aura"), [[1.5, 0]]);
    const ev = run(g, 120);
    expect(hits(ev, d[0]!.id).length).toBeGreaterThan(0);
    expect(ev.some((e) => e.t === "attack" && e.kind === "aura")).toBe(true);
  });

  it("auto_shot fires at the nearest enemy on its own", () => {
    const { g, d } = setup("top", weapon("auto_shot"), [[0, -4]]);
    const ev = run(g, 60);
    expect(hits(ev, d[0]!.id).length).toBeGreaterThan(0);
  });

  it("heal_pulse restores health", () => {
    const { g } = setup("top", weapon("heal_pulse"), []);
    g.player.hp = 40;
    run(g, 1, { buttons: Button.Attack });
    expect(g.player.hp).toBeGreaterThan(40);
  });

  it("none never attacks", () => {
    const { g } = setup("top", weapon("none"), [[1, 0]]);
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 20));
    expect(ev.some((e) => e.t === "attack" || e.t === "hit")).toBe(false);
  });

  it("every weapon kind is in the table", () => {
    expect(Object.keys(WEAPON_IMPLS).length).toBe(14);
  });
});

describe("aim modes", () => {
  it("twin_stick aims with the aim vector", () => {
    const { g } = setup("top", weapon("ranged_shot"), [], (s) => (s.player.aim = "twin_stick"));
    const ev = run(g, 1, { buttons: Button.Attack, aimX: 0, aimY: 1 });
    expect((ev.find((e) => e.t === "shoot") as { dir: number }).dir).toBeCloseTo(Math.PI / 2, 5);
  });

  it("auto aims at the nearest enemy", () => {
    const { g } = setup("top", weapon("ranged_shot"), [[-3, -3]], (s) => (s.player.aim = "auto"));
    const ev = run(g, 1, { buttons: Button.Attack });
    expect((ev.find((e) => e.t === "shoot") as { dir: number }).dir).toBeCloseTo(-Math.PI * 0.75, 1);
  });

  it("facing aims where the player moved", () => {
    const { g } = setup("top", weapon("ranged_shot"), []);
    run(g, 5, { moveY: -1 });
    const ev = run(g, 1, { buttons: Button.Attack });
    expect((ev.find((e) => e.t === "shoot") as { dir: number }).dir).toBeCloseTo(-Math.PI / 2, 5);
  });
});

describe("elements and the damage pipeline", () => {
  const hitWith = (element: string, dummies: [number, number][] = [[1.2, 0]]) => {
    const r = setup("top", weapon("melee_swing", { element: element as never }), dummies);
    r.g.player.dir = 0;
    const ev = run(r.g, 1, { buttons: Button.Attack }).concat(run(r.g, 4));
    return { ...r, ev };
  };

  it("fire burns over time", () => {
    const { g, d } = hitWith("fire");
    expect(d[0]!.flags & Flag.Burning).toBeTruthy();
    const hp = d[0]!.hp;
    run(g, 90);
    expect(d[0]!.hp).toBeLessThan(hp);
  });

  it("ice chills", () => {
    const { d } = hitWith("ice");
    expect(d[0]!.flags & Flag.Chilled).toBeTruthy();
  });

  it("poison deals slow damage", () => {
    const { g, d } = hitWith("poison");
    const hp = d[0]!.hp;
    run(g, 130);
    expect(d[0]!.hp).toBeLessThan(hp);
    expect(d[0]!.flags & Flag.Poisoned).toBeTruthy();
  });

  it("electric stuns and chains to one nearby target", () => {
    const { ev, d } = hitWith("electric", [[1.2, 0], [3.5, 0]]);
    expect(d[0]!.flags & Flag.Stunned).toBeTruthy();
    expect(hits(ev, d[1]!.id).length).toBe(1);
  });

  it("arcane ignores shields", () => {
    const a = setup("top", weapon("melee_swing"), [[1.2, 0]]);
    a.d[0]!.flags |= Flag.Shielded;
    a.g.player.dir = 0;
    const ev1 = run(a.g, 1, { buttons: Button.Attack }).concat(run(a.g, 4));
    expect(hits(ev1).length).toBe(0);
    expect(ev1.some((e) => e.t === "blocked")).toBe(true);
    const b = setup("top", weapon("melee_swing", { element: "arcane" }), [[1.2, 0]]);
    b.d[0]!.flags |= Flag.Shielded;
    b.g.player.dir = 0;
    const ev2 = run(b.g, 1, { buttons: Button.Attack }).concat(run(b.g, 4));
    expect(hits(ev2).length).toBe(1);
  });

  it("crits double damage", () => {
    const { ev } = hitWith("none");
    const base = (hits(ev)[0] as { dmg: number; crit: boolean });
    const c = setup("top", weapon("melee_swing"), [[1.2, 0]], (s) => {
      s.upgrades.push({ id: "luckyhit", name: "x", desc: "x", stat: "crit", amount: 100, maxStacks: 1 });
    });
    c.g.d.state.player.upgrades.luckyhit = 1;
    c.g.recalcPlayer();
    c.g.player.dir = 0;
    const ev2 = run(c.g, 1, { buttons: Button.Attack }).concat(run(c.g, 4));
    const h = hits(ev2)[0] as { dmg: number; crit: boolean };
    expect(h.crit).toBe(true);
    expect(h.dmg).toBe(base.crit ? base.dmg : base.dmg * 2);
  });

  it("hits stagger enemies and trigger hit-stop", () => {
    const { ev, d } = hitWith("none");
    expect(d[0]!.staggerT).toBeGreaterThan(0);
    expect(ev.some((e) => e.t === "hitstop" && e.ticks >= 3 && e.ticks <= 5)).toBe(true);
  });

  it("player i-frames: never hit twice within the window, and not during a dash", () => {
    const { g, d } = setup("side", weapon("none"), [[0.3, 0]]);
    d[0]!.dmg = 10;
    const ev = run(g, Math.floor(SIDE.hurtInvuln * 60) - 5);
    expect(ev.filter((e) => e.t === "player_hurt").length).toBe(1);
    const ev2 = run(g, 20);
    expect(ev2.filter((e) => e.t === "player_hurt").length).toBeLessThanOrEqual(1);
    // Dashing through an enemy never hurts.
    const r = setup("side", weapon("none"), [[2.2, 0]]);
    r.d[0]!.dmg = 10;
    const ev3 = run(r.g, 1, { moveX: 1, buttons: Button.Dash }).concat(run(r.g, 8, { moveX: 1 }));
    expect(ev3.filter((e) => e.t === "player_hurt").length).toBe(0);
  });

  it("armor reduces damage taken", () => {
    const { g, d } = setup("side", weapon("none"), [[0.3, 0]], (s) => {
      s.upgrades.push({ id: "plate", name: "x", desc: "x", stat: "armor", amount: 50, maxStacks: 1 });
    });
    g.d.state.player.upgrades.plate = 1;
    g.recalcPlayer();
    d[0]!.dmg = 20;
    const ev = run(g, 2);
    expect((ev.find((e) => e.t === "player_hurt") as { dmg: number }).dmg).toBe(10);
  });

  it("killing a heavy enemy gives a longer hit-stop", () => {
    const { g, d } = setup("top", weapon("melee_swing", { damage: 5 }), [[1.2, 0]]);
    d[0]!.hp = 1;
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 3));
    expect(ev.some((e) => e.t === "hitstop" && e.ticks >= 8 && e.ticks <= 10)).toBe(true);
    expect(ev.some((e) => e.t === "death")).toBe(true);
  });
});
