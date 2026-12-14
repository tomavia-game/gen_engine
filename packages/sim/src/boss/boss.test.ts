import { describe, expect, it, vi } from "vitest";
import { FAIR, type BossPhase, type SimEvent } from "@gen/spec";
import type { Entity } from "../entity";
import { damage } from "../combat/damage";
import { run } from "../testing";
import { bareSpec, game, world } from "../test-utils";
import { spawnMinion } from "./helpers";
import { archetypeFor } from "../ai/registry";
import { spawnEnemy } from "../spawn";
import { BOSS_PATTERN_IMPLS, patternFor } from "./registry";

const SIDE_ARENA = `
  ##############################
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #............................#
  #..P..................B......#
  ##############################`;
const TOP_ARENA = `
  ##############################
  #............................#
  #............................#
  #............................#
  #...P...............B........#
  #............................#
  #............................#
  #............................#
  ##############################`;

function fight(view: "side" | "top", phases: BossPhase[], balance?: Record<string, number>) {
  const spec = bareSpec(view, (s) => {
    const b = view === "side" ? s.bosses[0]! : s.bosses[0]!;
    b.phases = phases;
    b.movement = "stationary";
    b.flying = false;
    s.player.primary = "";
    s.player.secondary = "";
  });
  const ref = spec.bosses[0]!.id;
  const g = game(spec, world({
    map: view === "side" ? SIDE_ARENA : TOP_ARENA,
    legend: { B: { spawn: { kind: "boss", ref } } },
    rooms: [{ id: "arena", rect: { x: 1, y: 1, w: 28, h: view === "side" ? 7 : 7 }, beat: "boss", lock: true, seal: false }],
  }, view), 1, balance);
  g.d.pl.godMode = true;
  const boss = (g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
  return { g, boss, ref };
}

const P = (pattern: string, extra: Record<string, unknown> = {}) => ({ pattern, power: 3, speed: 3, element: "none", minion: "", ...extra }) as BossPhase["attacks"][number];

describe("boss framework", () => {
  it("intro: wakes in its room, emits intro and banner, locks the camera to the arena", () => {
    const { g } = fight("side", [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }]);
    const ev = run(g, 5);
    expect(ev.some((e) => e.t === "boss" && e.state === "intro")).toBe(true);
    expect(g.state.boss?.phases).toBe(1);
    expect(g.state.camera.bounds).toEqual({ x: 1, y: 1, w: 28, h: 7 });
    expect(g.state.music).toBe(g.spec.look.music.boss);
  });

  for (const view of ["side", "top"] as const) {
    it(`${view}: fan telegraphs, fires a spread, and recovers at least FAIR.minRecovery`, () => {
      const { g, boss } = fight(view, [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }]);
      const log: { t: number; e: SimEvent }[] = [];
      let tellTicks = 0;
      for (let i = 0; i < 600; i++) {
        for (const e of run(g, 1)) log.push({ t: i, e });
        if (boss.telegraphs.length) tellTicks++;
      }
      const tells = log.filter((x) => x.e.t === "tell" && x.e.id === boss.id).map((x) => x.t);
      const shots = log.filter((x) => x.e.t === "shoot").map((x) => x.t);
      expect(tells.length).toBeGreaterThan(2);
      expect(shots.length).toBeGreaterThanOrEqual(5);
      // Each volley follows its tell by at least minTell, and the next tell waits for recovery.
      const firstShot = shots[0]!;
      expect(firstShot - tells[0]!).toBeGreaterThanOrEqual(Math.floor(FAIR.minTell * 60));
      const nextTell = tells.find((t) => t > firstShot)!;
      expect(nextTell - firstShot).toBeGreaterThanOrEqual(Math.floor(FAIR.minRecovery * 60));
      expect(tellTicks).toBeGreaterThan(0);
    });

    it(`${view}: charge telegraphs a line, then dashes along it`, () => {
      const { g, boss } = fight(view, [{ untilHpPct: 0, attacks: [P("charge")], bark: "" }]);
      run(g, Math.ceil(1.6 * 60) + 40);
      expect(boss.telegraphs[0]?.shape ?? "line").toBe("line");
      const x0 = boss.x;
      let maxSpeed = 0;
      for (let i = 0; i < 120; i++) {
        run(g, 1);
        maxSpeed = Math.max(maxSpeed, Math.abs(boss.vx));
      }
      expect(maxSpeed).toBeGreaterThan(10);
      expect(boss.x).toBeLessThan(x0);
    });
  }

  it("phases: thresholds change phase with a bark, a long hit-stop and invulnerability", () => {
    const { g, boss, ref } = fight("side", [
      { untilHpPct: 50, attacks: [P("fan")], bark: "one" },
      { untilHpPct: 0, attacks: [P("charge")], bark: "two" },
    ]);
    run(g, 120);
    const phaseEvents: SimEvent[] = [];
    g.signal = ((orig) => (t, r, n) => {
      if (t === "boss_phase") phaseEvents.push({ t: "boss", ref: r, state: "phase", phase: n, bark: "" });
      orig.call(g, t, r, n);
    })(g.signal);
    damage(g, boss, boss.maxHp * 0.6, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    const ev = g.drainEvents();
    expect(ev.some((e) => e.t === "boss" && e.state === "phase" && e.bark === "two" && e.phase === 2)).toBe(true);
    expect(ev.some((e) => e.t === "hitstop" && e.ticks >= 16)).toBe(true);
    expect(phaseEvents.some((e) => e.t === "boss" && e.phase === 2 && e.ref === ref)).toBe(true);
    expect(g.state.boss?.phase).toBe(2);
    expect(damage(g, boss, 10, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 })).toBe(false);
  });

  it("defeat: event, slow motion, and the boss is recorded as down", () => {
    const { g, boss, ref } = fight("top", [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }]);
    run(g, 120);
    damage(g, boss, boss.maxHp + 10, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    const ev = g.drainEvents();
    expect(ev.some((e) => e.t === "boss" && e.state === "defeated")).toBe(true);
    expect(g.d.bossesDown).toContain(ref);
    run(g, 30);
    expect(g.state.timeScale).toBeLessThan(1);
    run(g, 300);
    expect(g.state.boss).toBeNull();
    expect(g.state.timeScale).toBe(1);
  });

  it("minions are capped at FAIR.maxMinions", () => {
    const { g, boss } = fight("top", [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }]);
    const made = [];
    for (let i = 0; i < 8; i++) made.push(spawnMinion(g, boss, "mill_rat", 10, 4));
    expect(made.filter(Boolean).length).toBe(FAIR.maxMinions);
  });

  it("<boss>.minions softens that boss's summons alone (health and damage), and the damage holds after a stagger", () => {
    const ph = [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }];
    const plain = fight("side", ph);
    const ref = plain.ref;
    const a = spawnMinion(plain.g, plain.boss, "snow_bat", 10, 4)!;
    // Without the key nothing changes: the same numbers with an unrelated balance key present.
    const same = fight("side", ph, { "other_boss.minions": 0.3 });
    const b = spawnMinion(same.g, same.boss, "snow_bat", 10, 4)!;
    expect([b.dmg, b.maxHp, b.ai.contact]).toEqual([a.dmg, a.maxHp, a.ai.contact]);
    const soft = fight("side", ph, { [`${ref}.minions`]: 0.5 });
    const m = spawnMinion(soft.g, soft.boss, "snow_bat", 10, 4)!;
    expect(m.dmg).toBe(Math.max(1, Math.round(a.dmg * 0.5)));
    expect(m.maxHp).toBe(Math.max(1, Math.round(a.maxHp * 0.5)));
    expect(m.hp).toBe(m.maxHp);
    // A flyer restores its contact damage after a stagger (flyer.interrupt): the factor is on that copy too.
    archetypeFor(soft.g, m.arch).interrupt?.(m, soft.g);
    expect(m.dmg).toBe(Math.max(1, Math.round(a.dmg * 0.5)));
    // An enemy of the same kind that is not a summon is untouched.
    const loose = spawnEnemy(soft.g, "snow_bat", 12, 4, true)!;
    expect(loose.dmg).toBe(a.dmg);
  });

  it("unimplemented patterns fall back to fan with one warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    patternFor("nope_pattern");
    expect(patternFor("nope_pattern")).toBe(BOSS_PATTERN_IMPLS.fan);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("the player is kept inside the arena during the fight", () => {
    const { g } = fight("top", [{ untilHpPct: 0, attacks: [P("fan")], bark: "" }]);
    run(g, 5);
    g.player.x = 0.2;
    run(g, 2);
    expect(g.player.x).toBeGreaterThanOrEqual(1 + g.player.w / 2 - 1e-6);
  });
});
