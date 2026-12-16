/**
 * A boss's body is not an attack (the boss body rule, simulation version 2: spec.meta.sim >= SIM_BOSS_BODY). Every
 * boss attack shows a tell of at least FAIR.minTell; walking into a boss that stands, stalks or recovers shows none.
 * In a game with the rule, the body hurts only while a pattern marked `body` in registry.ts strikes, after its tell;
 * a game without meta.sim (every stored game) plays the old rule (the body hurts in every state but dormant and
 * intro), and these tests show both.
 */
import { afterEach, describe, expect, it } from "vitest";
import { BOSS_PATTERNS, Button, FAIR, SIM_BOSS_BODY, SIM_VERSION, type BossAttack, type BossPhase } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import type { Game } from "../game";
import { FEEL } from "../feel";
import { run } from "../testing";
import { mainTell } from "../ai/kit";
import { openGame, openSpec } from "../open/core/test-helpers";
import { openTestWorld } from "../open/core/testworld";
import { setMissionDeps } from "../open/missions/deps";
import { spawnEnemy } from "../spawn";
import { atk, bossFight as fightAt, clearAdds, type FightOpts } from "./dodge-kit";
import { enterPhase } from "./machine";
import { BODY_PATTERNS, patternFor } from "./registry";

/** Whether the next game a test makes has the rule: its spec carries meta.sim = SIM_BOSS_BODY, or no meta.sim. */
let ruleOn = false;
const setRule = (on: boolean) => (ruleOn = on);
afterEach(() => setRule(false));
const bossFight = (view: "side" | "top", phases: BossPhase[], o: FightOpts = {}) => fightAt(view, phases, ruleOn ? { ...o, sim: SIM_BOSS_BODY } : o);

const VIEWS = ["side", "top"] as const;
const one = (a: BossAttack[]): BossPhase[] => [{ untilHpPct: 0, attacks: a, bark: "" }];
const two = (a: BossAttack[]): BossPhase[] => [{ untilHpPct: 50, attacks: a, bark: "" }, { untilHpPct: 0, attacks: a, bark: "" }];

function hurtsOf(g: Game, n: number, frame: Parameters<typeof run>[2] = {}): number {
  let k = 0;
  for (const e of run(g, n, frame)) if (e.t === "player_hurt") k++;
  return k;
}

/** Keep the player standing inside the boss's body for `ticks` (or while `more` holds), counting hurts. */
function standInside(g: Game, boss: Entity, ticks: number, each?: () => void, more: () => boolean = () => true): number {
  let hurts = 0;
  for (let i = 0; i < ticks && more(); i++) {
    each?.();
    g.player.x = boss.x;
    g.player.y = boss.y;
    g.player.vx = g.player.vy = 0;
    hurts += hurtsOf(g, 1);
  }
  return hurts;
}

/** Run (the player unhurtable) until the boss is in `st`. */
function runTo(g: Game, boss: Entity, st: string, max = 1200): void {
  const god = g.d.pl.godMode;
  g.d.pl.godMode = true;
  for (let i = 0; i < max && boss.boss!.st !== st; i++) run(g, 1);
  g.d.pl.godMode = god;
  expect(boss.boss!.st).toBe(st);
}

/** Never let the boss start an attack, so only its body can touch the player. */
const noAttacks = (boss: Entity) => () => {
  boss.boss!.rec = Math.max(boss.boss!.rec, 10);
};

describe("a boss's body is not an attack (simulation version 2)", () => {
  /**
   * Pinned on purpose. The rule is per game: a stored game has no meta.sim and keeps the old rule, so it plays
   * exactly as the bots verified it; the current simulation version, which the pipeline writes into new games,
   * has it. Nothing global switches it.
   */
  it("is off for a game without meta.sim and on from SIM_BOSS_BODY, which the current version includes", () => {
    expect(SIM_BOSS_BODY).toBe(2);
    expect(SIM_VERSION).toBeGreaterThanOrEqual(SIM_BOSS_BODY);
    expect((FEEL as Record<string, unknown>).bossBodyInAttackOnly).toBeUndefined();
    const old = fightAt("side", one([atk("fan")]));
    expect(old.g.spec.meta.sim).toBeUndefined();
    const v1 = fightAt("side", one([atk("fan")]), { sim: 1 });
    const v2 = fightAt("side", one([atk("fan")]), { sim: SIM_BOSS_BODY });
    for (const f of [old, v1, v2]) {
      runTo(f.g, f.boss, "idle");
      f.boss.boss!.rec = 10;
    }
    expect(old.boss.dmg).toBeGreaterThan(0);
    expect(v1.boss.dmg).toBe(old.boss.dmg);
    expect(v2.boss.dmg).toBe(0);
  });

  it("the body attacks are listed in one place: charge and dash_combo", () => {
    expect([...BODY_PATTERNS].sort()).toEqual(["charge", "dash_combo"]);
  });

  for (const view of VIEWS) {
    describe(`${view} view`, () => {
      for (const on of [true, false]) {
        const rule = on ? "on: no contact damage" : "off (the old rule): contact damage";
        it(`idle: a player standing inside the body for 3 s, rule ${rule}`, () => {
          setRule(on);
          const { g, boss } = bossFight(view, one([atk("fan")]));
          runTo(g, boss, "idle");
          const hurts = standInside(g, boss, 180, noAttacks(boss));
          if (on) expect(hurts).toBe(0);
          else expect(hurts).toBeGreaterThan(0);
        });

        it(`stalking toward the player, standing inside for 3 s, rule ${rule}`, () => {
          setRule(on);
          const { g, boss } = bossFight(view, one([atk("fan")]), { movement: "stalk" });
          runTo(g, boss, "idle");
          const hurts = standInside(g, boss, 180, noAttacks(boss));
          if (on) expect(hurts).toBe(0);
          else expect(hurts).toBeGreaterThan(0);
        });

        it(`recovering after a charge, standing inside for the whole recovery, rule ${rule}`, () => {
          setRule(on);
          const { g, boss } = bossFight(view, one([atk("charge")]));
          runTo(g, boss, "attack");
          runTo(g, boss, "idle");
          expect(boss.boss!.rec).toBeGreaterThanOrEqual(FAIR.minRecovery);
          const hurts = standInside(g, boss, 600, undefined, () => boss.boss!.st === "idle" && boss.boss!.rec > 0);
          if (on) expect(hurts).toBe(0);
          else expect(hurts).toBeGreaterThan(0);
        });

        it(`in a phase transition (bossCalm off), standing inside for all of it, rule ${rule}`, () => {
          setRule(on);
          expect(FEEL.bossCalm).toBe(false);
          const { g, boss } = bossFight(view, two([atk("fan")]));
          runTo(g, boss, "idle");
          enterPhase(g, boss, 1);
          const hurts = standInside(g, boss, 600, undefined, () => boss.boss!.st === "transition");
          if (on) expect(hurts).toBe(0);
          else expect(hurts).toBeGreaterThan(0);
        });

        it(`in the intro, standing inside: harmless with the rule ${on ? "on" : "off"} (as it always was)`, () => {
          setRule(on);
          const { g, boss } = bossFight(view, one([atk("fan")]));
          run(g, 1);
          expect(boss.boss!.st).toBe("intro");
          // Counted over the ticks that end still in the intro: under the old rule the tick the intro ends
          // restores the body's contact damage (and may hurt at once); with the rule on that tick is harmless too.
          let hurts = 0;
          let last = 0;
          for (let i = 0; i < 600 && boss.boss!.st === "intro"; i++) {
            g.player.x = boss.x;
            g.player.y = boss.y;
            g.player.vx = g.player.vy = 0;
            last = hurtsOf(g, 1);
            if (boss.boss!.st === "intro") hurts += last;
          }
          expect(boss.boss!.st).toBe("idle");
          expect(hurts).toBe(0);
          if (on) expect(last).toBe(0);
        });
      }

      for (const id of BODY_PATTERNS) {
        it(`${id}: the body hurts only while it strikes, after its tell has run at least FAIR.minTell`, () => {
          setRule(true);
          const { g, boss } = bossFight(view, one([atk(id)]));
          g.player.x = boss.x - 3;
          const seen = new Set<Tell>();
          let latest: Tell | null = null;
          let was = 0;
          let strikes = 0;
          let hurts = 0;
          for (let i = 0; i < 900; i++) {
            hurts += hurtsOf(g, 1);
            for (const tg of boss.telegraphs as Tell[]) {
              if (seen.has(tg)) continue;
              seen.add(tg);
              latest = tg;
            }
            const dmg = boss.dmg;
            if (dmg > 0) {
              expect(boss.boss!.st).toBe("attack");
              expect(patternFor(id).body).toBe(true);
              if (was <= 0) {
                strikes++;
                expect(latest).not.toBeNull();
                expect(latest!.el).toBeGreaterThanOrEqual(FAIR.minTell);
                expect(latest!.el).toBeGreaterThanOrEqual(latest!.dur);
              }
            }
            was = dmg;
          }
          expect(strikes).toBeGreaterThan(1);
          // A player standing still in its path is hit by the body: the attack still hurts.
          expect(hurts).toBeGreaterThan(0);
        });

        it(`${id}: wind-up: a boss standing on the player while its tell shows does not hurt until the strike begins`, () => {
          setRule(true);
          const { g, boss } = bossFight(view, one([atk(id)]));
          let tellTicks = 0;
          let hurts = 0;
          for (let i = 0; i < 900; i++) {
            const winding = boss.boss!.st === "attack" && boss.boss!.pat.st === "tell";
            g.d.pl.godMode = !winding;
            if (winding) {
              g.player.x = boss.x;
              g.player.y = boss.y;
              g.player.vx = g.player.vy = 0;
            } else g.player.x = boss.x - 4;
            const h = hurtsOf(g, 1);
            // The tick the tell completes the strike begins: that tick may hurt, as the strike.
            if (winding && boss.boss!.pat.st === "tell") {
              tellTicks++;
              hurts += h;
            }
          }
          expect(tellTicks).toBeGreaterThan(60);
          expect(hurts).toBe(0);
        });

        it(`${id}: the strike hurts inside the reach its telegraph drew, and not outside it`, () => {
          setRule(true);
          const { g, boss } = bossFight(view, one([atk(id)]));
          g.player.x = boss.x - 3;
          const cy = () => (view === "side" ? boss.y - boss.h / 2 : boss.y);
          let drawn: { x: number; y: number; dir: number; r: number; w: number } | null = null;
          let was = 0;
          let strikes = 0;
          let over = -Infinity;
          let side = 0;
          let hurtsBehind = 0;
          for (let i = 0; i < 1200; i++) {
            const tg = boss.telegraphs[0] as Tell | undefined;
            if (tg && boss.boss!.pat.st === "tell") drawn = { x: tg.x, y: tg.y, dir: tg.dir, r: tg.r, w: tg.w };
            const h = hurtsOf(g, 1);
            if (boss.dmg > 0) {
              expect(drawn).not.toBeNull();
              const d = drawn!;
              const c = Math.cos(d.dir);
              const s = Math.sin(d.dir);
              const along = (boss.x - d.x) * c + (cy() - d.y) * s;
              const across = Math.abs(-(boss.x - d.x) * s + (cy() - d.y) * c);
              over = Math.max(over, along + boss.w / 2 - d.r);
              side = Math.max(side, across);
              if (was <= 0) {
                strikes++;
                // Odd strikes: the player stands behind the line's start, outside what it drew.
                if (strikes % 2) {
                  g.player.x = d.x - c * (boss.w / 2 + 1.5);
                  if (view === "top") g.player.y = d.y - s * (boss.w / 2 + 1.5);
                  g.player.vx = g.player.vy = 0;
                }
              } else if (strikes % 2) hurtsBehind += h;
            }
            was = boss.dmg;
          }
          expect(strikes).toBeGreaterThan(1);
          // The body stays on the drawn line, and a player behind the line's start is never hit by it.
          expect(side).toBeLessThan(0.05);
          expect(hurtsBehind).toBe(0);
          // How far the body's front runs past the end of the drawn line (tiles): never more than one tick of
          // travel. (charge used to draw the line to where the body's centre stops, so its front half and the
          // dash's extra tile ran past the drawn end.)
          const tick = (13 + 2.2 * 5) / 60 + 0.05;
          expect(over).toBeLessThanOrEqual(tick);
        });
      }

      it(`charge: the stun after it hits a wall (the player's opening) and the slow-down are harmless`, () => {
        setRule(true);
        const { g, boss } = bossFight(view, one([atk("charge")]));
        let after = 0;
        let stun = 0;
        let hurts = 0;
        for (let i = 0; i < 1200; i++) {
          const p = boss.boss!.pat;
          const open = boss.boss!.st === "attack" && (p.st === "stun" || p.st === "slow");
          g.d.pl.godMode = !open;
          if (open) {
            g.player.x = boss.x;
            g.player.y = boss.y;
            g.player.vx = g.player.vy = 0;
          } else if (boss.boss!.st !== "attack") g.player.x = Math.min(boss.x + 3, 27);
          const h = hurtsOf(g, 1);
          if (open && boss.boss!.st === "attack") {
            after++;
            if (p.st === "stun") stun++;
            hurts += h;
          }
        }
        expect(stun).toBeGreaterThan(20);
        expect(after).toBeGreaterThan(20);
        expect(hurts).toBe(0);
      });

      it("every other attack leaves the body harmless, and every attack still hurts a player standing still", () => {
        setRule(true);
        const ids = Object.keys(BOSS_PATTERNS).filter((p) => p !== "enrage");
        const harmless: string[] = [];
        for (const id of ids) {
          const { g, boss } = bossFight(view, one([atk(id, id === "summon" || id === "shield_phase" ? { minion: "minion" } : {})]));
          g.player.x = boss.x - 3;
          let hurts = 0;
          for (let i = 0; i < 1200; i++) {
            // Summon hurts through its minions: they are left to reach the player.
            if (i % 150 === 149 && id !== "summon") clearAdds(g, boss);
            hurts += hurtsOf(g, 1);
            if (!patternFor(id).body) expect(boss.dmg, `${id} body at tick ${i}`).toBe(0);
          }
          if (hurts === 0) harmless.push(id);
        }
        expect(harmless).toEqual([]);
      });

      it("ordinary enemies still deal contact damage", () => {
        setRule(true);
        const { g, boss } = bossFight(view, one([atk("fan")]));
        g.remove(boss);
        const m = spawnEnemy(g, "minion", g.player.x + 1, g.player.y, false)!;
        expect(m).toBeTruthy();
        run(g, 40);
        const hurts = standInside(g, m, 120);
        expect(hurts).toBeGreaterThan(0);
      });

      for (const on of [true, false]) {
        it(`a walk${view === "side" ? "-and-jump" : ""}-only player who walks into a stalking boss is ${on ? "not hurt" : "hurt under the old rule"}`, () => {
          setRule(on);
          const { g, boss } = bossFight(view, one([atk("fan")]), { movement: "stalk" });
          runTo(g, boss, "idle");
          const hold = noAttacks(boss);
          let hurts = 0;
          let touched = false;
          for (let i = 0; i < 300; i++) {
            hold();
            const dir = boss.x >= g.player.x ? 1 : -1;
            const jump = view === "side" && i % 45 === 0 ? Button.Jump : 0;
            hurts += hurtsOf(g, 1, { moveX: dir, buttons: jump });
            if (Math.abs(boss.x - g.player.x) < boss.w / 2) touched = true;
          }
          expect(touched).toBe(true);
          if (on) expect(hurts).toBe(0);
          else expect(hurts).toBeGreaterThan(0);
        });
      }
    });
  }
});

/** A drawn line telegraph, as the renderer shows it for one tick. */
type Line = { x: number; y: number; r: number; w: number; dir: number };

/** Whether the line covers the point: along it from its start to its end, and across within its width (+ `half`). */
function covers(l: Line, x: number, y: number, half: number): boolean {
  const c = Math.cos(l.dir);
  const s = Math.sin(l.dir);
  const along = (x - l.x) * c + (y - l.y) * s;
  const across = Math.abs(-(x - l.x) * s + (y - l.y) * c);
  return along >= -1e-6 && along <= l.r + 1e-6 && across <= l.w / 2 + half;
}

/**
 * The first strike of a body attack against a player who, once the tell has stopped tracking, stands at `where`
 * (rear: a quarter of the body behind its centre, inside the body at rest; far: a quarter of the body past where
 * the old charge line ended, inside where the front reaches). Returns whether that player was hit and for how many
 * seconds the drawn warning covered that place before the hit (or before the strike ended).
 */
function strikeAt(view: "side" | "top", id: string, where: "rear" | "far"): { hit: boolean; under: number } {
  setRule(true);
  const { g, boss } = bossFight(view, one([atk(id)]));
  const start = { x: boss.x - 3, y: boss.y };
  const pin = (x: number, y: number) => {
    g.player.x = x;
    g.player.y = y;
    g.player.vx = g.player.vy = 0;
  };
  g.d.pl.godMode = true;
  for (let i = 0; i < 1200 && !(boss.boss!.st === "attack" && boss.boss!.pat.st === "tell"); i++) {
    pin(start.x, start.y);
    run(g, 1);
  }
  expect(boss.boss!.pat.st).toBe("tell");
  const lines: Line[] = [];
  let target: { x: number; y: number } | null = null;
  let struck = false;
  let hit = false;
  const half = view === "side" ? g.player.h / 2 : Math.max(g.player.w, g.player.h) / 2;
  for (let i = 0; i < 900; i++) {
    const p = boss.boss!.pat;
    const tg = p.st === "tell" ? mainTell(boss) : undefined;
    if (tg) {
      lines.push({ x: tg.x, y: tg.y, r: tg.r, w: tg.w, dir: tg.dir });
      if (!target && tg.t >= 0.6) {
        const c = Math.cos(p.dir);
        const s = Math.sin(p.dir);
        const d = where === "rear" ? -boss.w / 4 : p.len + boss.w / 4;
        target = { x: boss.x + c * d, y: boss.y + (view === "top" ? s * d : 0) };
        g.d.pl.godMode = false;
      }
    }
    if (target) pin(target.x, target.y);
    else pin(start.x, start.y);
    if (hurtsOf(g, 1) > 0) {
      hit = true;
      break;
    }
    if (boss.dmg > 0) struck = true;
    else if (struck) break;
  }
  expect(target).not.toBeNull();
  expect(struck || hit).toBe(true);
  const cy = view === "side" ? target!.y - g.player.h / 2 : target!.y;
  const under = lines.filter((l) => covers(l, target!.x, cy, half)).length * g.dt;
  return { hit, under };
}

describe("a body strike's warning covers every place it can hurt (rule on)", () => {
  for (const view of VIEWS) {
    for (const id of BODY_PATTERNS) {
      it(`${view} view, ${id}: a player inside the body's rear half when the tell ends is not hit, or was under the warning for FAIR.minTell`, () => {
        const { hit, under } = strikeAt(view, id, "rear");
        if (hit) expect(under).toBeGreaterThanOrEqual(FAIR.minTell);
      });
    }

    it(`${view} view, charge: a player at the far end of the run (past where the old line ended) is under the warning for FAIR.minTell before the hit`, () => {
      const { hit, under } = strikeAt(view, "charge", "far");
      expect(hit).toBe(true);
      expect(under).toBeGreaterThanOrEqual(FAIR.minTell);
    });
  }

  it("save and load in the middle of a body strike keep it armed, and the body returns to rest after it", () => {
    setRule(true);
    const make = () => bossFight("side", one([atk("charge")]));
    const a = make();
    a.g.d.pl.godMode = true;
    for (let i = 0; i < 1200 && !(a.boss.boss!.st === "attack" && a.boss.boss!.pat.st === "dash" && a.boss.dmg > 0); i++) run(a.g, 1);
    run(a.g, 2);
    expect(a.boss.boss!.pat.st).toBe("dash");
    expect(a.boss.dmg).toBeGreaterThan(0);
    const b = make();
    b.g.load(a.g.save());
    const bb = (b.g.state.entities as Entity[]).find((e) => e.kind === "boss")!;
    // The boss comes back exactly as it was saved (the player's health is not compared: load recomputes the
    // maximum the test raised).
    expect(JSON.stringify(bb)).toBe(JSON.stringify(a.boss));
    expect(bb.boss!.pat.st).toBe("dash");
    expect(bb.dmg).toBe(a.boss.dmg);
    // The loaded strike still hurts a player in its path ...
    b.g.d.pl.godMode = false;
    const c = Math.cos(bb.boss!.pat.dir);
    b.g.player.x = bb.x + c * (bb.w / 2 + 0.5);
    b.g.player.y = bb.y;
    b.g.player.vx = b.g.player.vy = 0;
    let hurts = 0;
    for (let i = 0; i < 30 && bb.dmg > 0; i++) hurts += hurtsOf(b.g, 1);
    expect(hurts).toBeGreaterThan(0);
    // ... and the body is back at rest once it is over, exactly as in the game that was not saved.
    a.g.d.pl.godMode = false;
    for (let i = 0; i < 600 && bb.boss!.st === "attack"; i++) run(b.g, 1);
    expect(bb.boss!.st).not.toBe("attack");
    expect(bb.dmg).toBe(0);
    const left = standInside(b.g, bb, 120, noAttacks(bb));
    expect(left).toBe(0);
  });

  describe("an open-world boss (open_saltmarrow's finale boss, Madame Orrin, in the Nightjar Tower)", () => {
    let restore: (() => void) | null = null;
    afterEach(() => restore?.());

    function tower() {
      restore = setMissionDeps({ vehicle: () => null, wanted: () => 0, seenBy: () => false });
      const spec = openSpec("open_saltmarrow", true, (s) => {
        if (ruleOn) s.meta.sim = SIM_BOSS_BODY;
      });
      const g = openGame(spec, {}, 1, openTestWorld(spec, 1));
      g.inject({ area: "nightjar_tower" });
      run(g, 2);
      expect(g.area.id).toBe("nightjar_tower");
      const boss = (g.state.entities as Entity[]).find((e) => e.kind === "boss" && e.ref === "glass_queen")!;
      expect(boss).toBeTruthy();
      g.d.pl.godMode = false;
      g.player.hp = g.player.maxHp = g.d.state.player.hp = g.d.state.player.maxHp = 1e6;
      return { g, boss };
    }

    it("is harmless at rest, hurts by body only in its dash_combo strike, and still hurts through its other strikes", () => {
      setRule(true);
      const { g, boss } = tower();
      const def = g.spec.bosses.find((b) => b.id === "glass_queen")!;
      const body = def.phases.flatMap((p) => p.attacks).filter((a) => patternFor(a.pattern).body);
      expect(body.map((a) => a.pattern)).toEqual(["dash_combo"]);
      // Wake the fight with the player beside the boss, then stand inside it at rest.
      g.player.x = boss.x - 2;
      g.player.y = boss.y;
      runTo(g, boss, "idle");
      expect(standInside(g, boss, 180, noAttacks(boss))).toBe(0);
      // Phase one has no body attack: its strikes hurt, the body never does.
      boss.boss!.rec = 0;
      let hurts = 0;
      for (let i = 0; i < 1200; i++) {
        g.player.x = boss.x - 3;
        g.player.y = boss.y;
        g.player.vx = g.player.vy = 0;
        hurts += hurtsOf(g, 1);
        expect(boss.dmg).toBe(0);
      }
      expect(hurts).toBeGreaterThan(0);
      // Phase two holds dash_combo: the body hurts while it strikes, and only then.
      enterPhase(g, boss, 1);
      let strikes = 0;
      let struckHurts = 0;
      for (let i = 0; i < 2400 && strikes < 2; i++) {
        const striking = boss.dmg > 0;
        if (striking) {
          expect(boss.boss!.st).toBe("attack");
          expect(boss.boss!.pat.st).toBe("dash");
          const c = Math.cos(boss.boss!.pat.dir);
          const s = Math.sin(boss.boss!.pat.dir);
          g.player.x = boss.x + c * (boss.w / 2 + 0.3);
          g.player.y = boss.y + s * (boss.h / 2 + 0.3);
        } else {
          g.player.x = boss.x - 3;
          g.player.y = boss.y;
        }
        g.player.vx = g.player.vy = 0;
        for (const e of run(g, 1)) if (striking && e.t === "player_hurt" && e.src === boss.id) struckHurts++;
        if (striking && boss.dmg <= 0) strikes++;
      }
      expect(strikes).toBeGreaterThan(0);
      expect(struckHurts).toBeGreaterThan(0);
    });
  });
});
