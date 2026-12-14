/**
 * Parity: shooting and melee on foot, against the reference behaviours of shipped games
 * (docs/feedback/research/mechanics-reference.md, section 3). Each `it` is one behaviour,
 * measured by driving the real sim or, where the behaviour is a table, over the whole table.
 */
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import {
  ARSENAL, Button, difficultyDamageMul, difficultyHpMul, ENEMY_ATTACK_COOLDOWN, ENEMY_DAMAGE, ENEMY_HP, ENEMY_TELL_TIME, FAIR,
  PLAYER_HP, PROJECTILE_SPEED, t5, TOP, WEAPON_COOLDOWN, WEAPON_DAMAGE, type GameSpec, type SimEvent, type Weapon,
} from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { FEEL } from "../feel";
import { startTell } from "../ai/helpers";
import { spawnEnemy } from "../spawn";
import { fairShotSpeed } from "../stats";
import { run } from "../testing";
import { bareSpec, game, OPEN_TOP, world } from "../test-utils";
import { city, onRoad } from "../open/crime/test-helpers";
import { crime } from "../open/crime/data";

// The top-view aim assist is built but off by default (FEEL.aimAssistDeg 0) until the bots are re-proven with it:
// this file measures the built behaviour, so it switches it on for itself.
const BUILT_AIM = 20;
let aimWas = 0;
beforeAll(() => ((aimWas = FEEL.aimAssistDeg), ((FEEL as { aimAssistDeg: number }).aimAssistDeg = BUILT_AIM)));
afterAll(() => ((FEEL as { aimAssistDeg: number }).aimAssistDeg = aimWas));

/** Reference thresholds (research note section 3.2 and 3.3; [C] community convention, [D] developer, [M] measured). */
export const COMBAT_REF = {
  /** 3.2 / 3.3 #1 [C]: soft-lock cone, half-angle in degrees (typical 15-30; the behaviour names ~20). */
  assistConeDeg: 20,
  /** 3.3 #3 [D S35, M S34]: hit pause on an ordinary hit, frames, and the cap for any hit. */
  hitPauseLight: [1, 6] as const,
  hitPauseCap: 20,
  /** 3.2 [C]: knockback per light hit, in body widths (0.3-1); we accept a little more. */
  knockbackBodies: [0.3, 1.5] as const,
  /** Convention: a gun fires on the press, no startup. Frames from the press to the shot. */
  gunStartupFrames: 0,
  /** 3.2 [C]: automatic fire, shots per second (pistol 3-5, SMG 10-15). */
  autoRate: [3, 15] as const,
  /** 3.2 / 3.3 #5 [C]: reload 1-2.5 s; a faster reload is only kinder, so only the top is a limit. */
  reloadMax: 2.5,
  /** 3.2 / 3.3 #9 [C]: an ordinary enemy dies in 2-5 pistol hits (time to kill 0.5-1.5 s). */
  pistolHits: [2, 5] as const,
  ttkMax: 1.5,
  /** 3.3 #9 [C]: the player survives at least this long under fire from one ordinary gunman. */
  surviveOneGunman: 4,
  /** 3.2 [C]: melee light attack startup 4-8 frames (sooner is kinder), active at least 2, a full swing under 25. */
  meleeStartupMax: 8,
  meleeActiveMin: 2,
  meleeSwingMax: 25,
  /** 3.3 #6 [C]: a melee press up to ~8 frames before the recovery ends fires on the first allowed frame. */
  comboBufferFrames: 8,
  /** 3.3 #8 [C]: a light hit staggers a basic enemy for 0.2-0.5 s and cancels an attack in startup. */
  stagger: [0.2, 0.5] as const,
  /** Convention: the swing moves the player slightly forward (tiles). */
  lunge: [0.05, 1] as const,
};

function weapon(kind: Weapon["kind"], o: Partial<Weapon> = {}): Weapon {
  return { id: "w_test", name: "Test", kind, damage: 3, speed: 3, range: 3, knockback: 2, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false, ...o };
}

/** A top-view game with one test weapon, `facing` aim, and still, harmless dummies at offsets from the player. */
function arena(w: Weapon, dummies: [number, number][], map = OPEN_TOP, mut?: (s: GameSpec) => void): { g: Game; d: Entity[] } {
  const spec = bareSpec("top", (s) => {
    s.weapons.push(w);
    s.player.primary = w.id;
    s.player.secondary = "";
    s.player.special = "";
    s.player.aim = "facing";
    s.enemies.push({ id: "dummy", name: "Dummy", archetype: "walker", look: { tags: "x" }, toughness: 5, speed: 1, power: 1, aggression: 1, element: "none", flying: false, minion: "", drops: [], behavior: "" });
    mut?.(s);
  });
  const g = game(spec, world({ map }, "top"));
  run(g, 2);
  const d = dummies.map(([dx, dy]) => {
    const e = spawnEnemy(g, "dummy", g.player.x + dx, g.player.y + dy, false)!;
    e.ai.speed = 0;
    e.dmg = 0;
    return e;
  });
  run(g, 1);
  return { g, d };
}

const hitsOn = (ev: SimEvent[], id: number) => ev.filter((e) => e.t === "hit" && e.target === id).length;

/** Steps one tick at a time until an event matches; returns the tick count (1-based) or -1. */
function ticksUntil(g: Game, pred: (e: SimEvent) => boolean, max: number, buttons = 0): number {
  for (let i = 1; i <= max; i++) if (run(g, 1, { buttons: i === 1 ? buttons : 0 }).some(pred)) return i;
  return -1;
}

describe("shooting", () => {
  it(`aim assist: a shot aimed within ${COMBAT_REF.assistConeDeg - 8} degrees of an enemy in range hits it; one aimed well outside the cone does not`, () => {
    const off = ((COMBAT_REF.assistConeDeg - 8) * Math.PI) / 180;
    const { g, d } = arena(weapon("ranged_shot"), [[6 * Math.cos(off), 6 * Math.sin(off)]]);
    g.player.dir = 0;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 40));
    expect(hitsOn(ev, d[0]!.id)).toBe(1);

    const wide = ((COMBAT_REF.assistConeDeg + 15) * Math.PI) / 180;
    const b = arena(weapon("ranged_shot"), [[6 * Math.cos(wide), 6 * Math.sin(wide)]]);
    b.g.player.dir = 0;
    const ev2 = run(b.g, 1, { buttons: Button.Attack }).concat(run(b.g, 40));
    expect(hitsOn(ev2, b.d[0]!.id)).toBe(0);
  });

  it("aim assist never locks through a wall, and picks the enemy nearest the aim line", () => {
    // A wall (row y 5, x 16..20) between the player (14.5, 6.5) and a dummy up and to the right: the shot goes as aimed.
    const rows = OPEN_TOP.split("\n");
    rows[6] = rows[6]!.replace("#............................#", "#...............#####........#");
    const { g, d } = arena(weapon("ranged_shot"), [[5, -3.5]], rows.join("\n"));
    g.player.dir = Math.atan2(-3.5, 5) + (12 * Math.PI) / 180;
    const ev = run(g, 1, { buttons: Button.Attack }).concat(run(g, 40));
    expect(hitsOn(ev, d[0]!.id)).toBe(0);
    // Two dummies in the cone, 15 and 5 degrees off: the one nearer the line is hit.
    const a = (deg: number, r: number): [number, number] => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
    const two = arena(weapon("ranged_shot"), [a(-15, 4), a(5, 7)]);
    two.g.player.dir = 0;
    const ev2 = run(two.g, 1, { buttons: Button.Attack }).concat(run(two.g, 40));
    expect(hitsOn(ev2, two.d[1]!.id)).toBe(1);
    expect(hitsOn(ev2, two.d[0]!.id)).toBe(0);
  });

  it("a gun fires on the press, with no startup", () => {
    const { g } = arena(weapon("ranged_shot"), []);
    const t = ticksUntil(g, (e) => e.t === "shoot", 10, Button.Attack);
    expect(t - 1).toBeLessThanOrEqual(COMBAT_REF.gunStartupFrames);
  });

  it("automatic fire runs at several shots a second, every speed tier, measured by holding the trigger", () => {
    for (const rate of ARSENAL.autoRate) {
      expect(rate).toBeGreaterThanOrEqual(COMBAT_REF.autoRate[0]);
      expect(rate).toBeLessThanOrEqual(COMBAT_REF.autoRate[1]);
    }
    const { g } = arena(weapon("ranged_auto", { speed: 3 }), []);
    const ev = run(g, 60, { buttons: Button.Attack });
    const n = ev.filter((e) => e.t === "shoot").length;
    expect(n).toBeGreaterThanOrEqual(t5(ARSENAL.autoRate, 3) - 1);
    expect(n).toBeLessThanOrEqual(t5(ARSENAL.autoRate, 3) + 1);
  });

  it("reloads take at most 2.5 s at every tier, can be started early, and switching away keeps every round", () => {
    for (const s of ARSENAL.reload) expect(s).toBeLessThanOrEqual(COMBAT_REF.reloadMax);
    const g = city();
    onRoad(g, 120.5);
    run(g, 1);
    g.inject({ items: { pistol_item: 1, pistol_ammo: 30 } });
    run(g, 2);
    run(g, 1, { buttons: Button.Attack, aimX: 1, aimY: 0 });
    run(g, 20);
    const held = g.state.player.inventory.pistol_ammo!;
    const ev = run(g, 1, { buttons: Button.Reload });
    expect(ev.some((e) => e.t === "weapon" && e.state === "reload")).toBe(true);
    // Cancel by switching to the fists and back: nothing is lost.
    run(g, 1, { buttons: Button.Prev });
    expect(crime(g).reload.pistol).toBeUndefined();
    expect(g.state.player.inventory.pistol_ammo).toBe(held);
  });

  it("time to kill: an ordinary enemy dies in 2-5 pistol hits within 1.5 s, at every region difficulty", () => {
    // Ordinary: toughness 2; a pistol: ranged_shot of damage tier 2-3 and speed tier 2-3.
    for (let diff = 1; diff <= 5; diff++) {
      for (const dmg of [2, 3]) {
        for (const spd of [2, 3]) {
          const hp = Math.round(t5(ENEMY_HP, 2) * difficultyHpMul(diff));
          const hits = Math.ceil(hp / t5(WEAPON_DAMAGE, dmg));
          const ttk = (hits - 1) * t5(WEAPON_COOLDOWN, spd);
          expect(hits, `d${diff} dmg${dmg}`).toBeGreaterThanOrEqual(COMBAT_REF.pistolHits[0]);
          expect(hits, `d${diff} dmg${dmg}`).toBeLessThanOrEqual(COMBAT_REF.pistolHits[1]);
          expect(ttk, `d${diff} dmg${dmg} spd${spd}`).toBeLessThanOrEqual(COMBAT_REF.ttkMax);
        }
      }
    }
  });

  it("one ordinary gunman needs at least 4 s of hits to fell the player", () => {
    // Ordinary: power 2, aggression 3, against a player of health tier 3, at every region difficulty.
    for (let diff = 1; diff <= 5; diff++) {
      const dmg = Math.round(t5(ENEMY_DAMAGE, 2) * difficultyDamageMul(diff));
      const hits = Math.ceil(t5(PLAYER_HP, 3) / dmg);
      const secs = (hits - 1) * (t5(ENEMY_ATTACK_COOLDOWN, 3) + t5(ENEMY_TELL_TIME, 3));
      expect(secs, `difficulty ${diff}`).toBeGreaterThanOrEqual(COMBAT_REF.surviveOneGunman);
    }
  });

  it("enemy shots are slower than the player's and every enemy attack is telegraphed", () => {
    for (let s = 1; s <= 5; s++) {
      const spec = bareSpec("top", (x) => (x.player.speed = s));
      expect(fairShotSpeed(spec, 1e9)).toBeLessThan(PROJECTILE_SPEED);
      expect(fairShotSpeed(spec, 1e9)).toBeLessThanOrEqual(t5(TOP.moveSpeed, s) * FAIR.maxProjectileSpeedRatio);
    }
    for (const t of ENEMY_TELL_TIME) expect(t).toBeGreaterThanOrEqual(FAIR.minTell);
  });
});

describe("hit feedback", () => {
  it("every hit gives, in the same step: a hit event, a short hit pause, a shake and a knockback push", () => {
    const { g, d } = arena(weapon("melee_swing", { knockback: 2 }), [[1.2, 0]]);
    g.player.dir = 0;
    const x0 = d[0]!.x;
    let ev: SimEvent[] = [];
    for (let i = 0; i < 20 && !ev.some((e) => e.t === "hit"); i++) ev = run(g, 1, { buttons: i === 0 ? Button.Attack : 0 });
    expect(ev.some((e) => e.t === "hit" && e.target === d[0]!.id)).toBe(true);
    const stop = ev.find((e) => e.t === "hitstop") as Extract<SimEvent, { t: "hitstop" }> | undefined;
    expect(stop).toBeTruthy();
    expect(stop!.ticks).toBeGreaterThanOrEqual(COMBAT_REF.hitPauseLight[0]);
    expect(stop!.ticks).toBeLessThanOrEqual(COMBAT_REF.hitPauseLight[1]);
    expect(ev.some((e) => e.t === "shake")).toBe(true);
    run(g, 20);
    const pushed = d[0]!.x - x0;
    expect(pushed / TOP.bodyW).toBeGreaterThanOrEqual(COMBAT_REF.knockbackBodies[0]);
    expect(pushed / TOP.bodyW).toBeLessThanOrEqual(COMBAT_REF.knockbackBodies[1]);
  });

  it("hit pauses: light hits 1-6 frames, heavier ones longer, no hit over 20 frames", () => {
    expect(FEEL.hitstopHit).toBeGreaterThanOrEqual(COMBAT_REF.hitPauseLight[0]);
    expect(FEEL.hitstopHit).toBeLessThanOrEqual(COMBAT_REF.hitPauseLight[1]);
    for (const heavy of [FEEL.hitstopCrit, FEEL.hitstopKill, FEEL.hitstopHeavyKill, FEEL.hitstopPlayerHurt]) {
      expect(heavy).toBeGreaterThanOrEqual(FEEL.hitstopHit);
      expect(heavy).toBeLessThanOrEqual(COMBAT_REF.hitPauseCap);
    }
  });
});

describe("melee", () => {
  it("startup under 8 frames, at least 2 active frames, the whole swing under 25 frames, at every speed tier", () => {
    for (let speed = 1; speed <= 5; speed++) {
      const { g, d } = arena(weapon("melee_swing", { speed }), [[1.2, 0]]);
      g.player.dir = 0;
      const startup = ticksUntil(g, (e) => e.t === "hit", 30, Button.Attack);
      expect(startup, `speed ${speed}`).toBeGreaterThan(0);
      expect(startup - 1, `speed ${speed}`).toBeLessThanOrEqual(COMBAT_REF.meleeStartupMax);
      const dur = Math.min(FEEL.swingMax, Math.max(FEEL.swingMin, t5(WEAPON_COOLDOWN, speed) * FEEL.swingFrac));
      expect(Math.floor(dur * FEEL.swingActive * 60), `speed ${speed}`).toBeGreaterThanOrEqual(COMBAT_REF.meleeActiveMin);
      expect(dur * 60, `speed ${speed}`).toBeLessThanOrEqual(COMBAT_REF.meleeSwingMax);
      expect(d[0]!.alive).toBe(true);
    }
  });

  it("a combo press up to 8 frames before the recovery ends fires on the first allowed frame", () => {
    for (let speed = 1; speed <= 5; speed++) {
      const { g } = arena(weapon("melee_swing", { speed, count: 3 }), [[6, 0]]);
      run(g, 1, { buttons: Button.Attack });
      const slot = g.d.slots[0]!;
      const ready = Math.ceil(slot.cd * 60 - 1e-6);
      run(g, ready - COMBAT_REF.comboBufferFrames);
      const ev: SimEvent[] = [];
      let at = -1;
      for (let i = 1; i <= COMBAT_REF.comboBufferFrames + 3 && at < 0; i++) {
        const e = run(g, 1, { buttons: i === 1 ? Button.Attack : 0 });
        ev.push(...e);
        if (e.some((x) => x.t === "attack")) at = i;
      }
      expect(at, `speed ${speed}`).toBeGreaterThan(0);
      expect(at, `speed ${speed}`).toBeLessThanOrEqual(COMBAT_REF.comboBufferFrames + 1);
      expect((ev.find((x) => x.t === "attack") as { combo: number }).combo).toBe(2);
    }
  });

  it("a light hit staggers a basic enemy for 0.2-0.5 s and cancels an attack it was winding up", () => {
    const { g, d } = arena(weapon("melee_swing", { knockback: 1 }), [[1.2, 0]]);
    const e = d[0]!;
    e.kbResist = 0;
    g.player.dir = 0;
    startTell(e, g, "dummy", "circle", g.player.x, g.player.y, 1, 0, 0, 1);
    e.ai.st = "tell";
    let ev: SimEvent[] = [];
    for (let i = 0; i < 20 && !ev.some((x) => x.t === "hit"); i++) ev = run(g, 1, { buttons: i === 0 ? Button.Attack : 0 });
    expect(e.staggerT).toBeGreaterThanOrEqual(COMBAT_REF.stagger[0] - 1 / 60);
    expect(e.staggerT).toBeLessThanOrEqual(COMBAT_REF.stagger[1]);
    run(g, 2);
    expect(e.telegraphs.length).toBe(0);
  });

  it("a swing moves the player slightly forward", () => {
    const { g } = arena(weapon("melee_swing"), [[6, 0]]);
    g.player.dir = 0;
    const x0 = g.player.x;
    run(g, 1, { buttons: Button.Attack });
    run(g, 20);
    const moved = g.player.x - x0;
    expect(moved).toBeGreaterThanOrEqual(COMBAT_REF.lunge[0]);
    expect(moved).toBeLessThanOrEqual(COMBAT_REF.lunge[1]);
  });
});
