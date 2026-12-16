/**
 * The fairness floor's proof for tall bosses (FAIR.sideBodyTall, sideBodyClear, sideBodyCross): a grounded
 * side-view boss drawn large, against the smallest kit a side-view player can have (walk and one jump, the
 * lowest speed and jump tiers, no dash, no double jump).
 *
 * - Its body can be got past: a running floor jump crosses it, standing or walking at the player, and a
 *   player it corners against a wall jumps out over it.
 * - The oracle (dodge-suite's telegraph-reading bot, which sees the harm band and width) survives the
 *   body-wide patterns at twice the size. The table of every pattern, scale and movement, with what fails and
 *   why, is in docs/feedback/streams/g-difficulty.md ("The fairness floor's proof (tall bosses)");
 *   GEN_DODGE_MATRIX=1 runs the whole of it (about 25 minutes) and checks every gap is a known one.
 */
import { describe, expect, it } from "vitest";
import { BOSS_PATTERNS, Button, FAIR, NO_INPUT, SIDE, type InputFrame } from "@gen/spec";
import { FEEL } from "../feel";
import { atk, bossFight, runOracle } from "./dodge-kit";
import { attacksFor } from "./dodge-suite";
import { harmBand, harmHalfWidth } from "./helpers";

type Fight = ReturnType<typeof bossFight>;

/** Walk and one jump, the lowest tiers. */
function minKit(scale: number, attacks = [atk("enrage")], movement = "stationary"): Fight {
  return bossFight("side", [{ untilHpPct: 0, attacks, bark: "" }], {
    movement,
    mut: (s) => {
      s.player.abilities = [];
      s.player.speed = 1;
      s.player.jump = 1;
      s.bosses[0]!.look.scale = scale;
    },
  });
}

/** Play a rule for `ticks`; count hits and whether the player ever stood on the boss's far side. */
function play(f: Fight, rule: (f: Fight, i: number) => InputFrame, ticks: number) {
  let hurts = 0;
  let crossed = false;
  // A boss is harmless until its intro is over: the rule starts once its body can hurt, or nothing here is tested.
  for (let w = 0; w < 600 && f.boss.dmg <= 0; w++) {
    f.g.step(NO_INPUT);
    f.g.drainEvents();
  }
  const side0 = Math.sign(f.g.player.x - f.boss.x);
  for (let i = 0; i < ticks; i++) {
    f.g.step(rule(f, i));
    for (const e of f.g.drainEvents()) if (e.t === "player_hurt") hurts++;
    if (f.g.player.grounded && Math.sign(f.g.player.x - f.boss.x) === -side0 && Math.abs(f.g.player.x - f.boss.x) > f.boss.w / 2) crossed = true;
  }
  return { hurts, crossed };
}

/** Run at the boss and jump when its body is `lead` tiles ahead. */
const runJump = (dir: number, lead: number) => (f: Fight): InputFrame => {
  const p = f.g.player;
  const gap = (f.boss.x - p.x) * dir - f.boss.w / 2;
  return { ...NO_INPUT, moveX: dir, buttons: gap < lead && gap > -f.boss.w ? Button.Jump : 0 };
};

describe("a tall boss's body can be got past with a single jump", () => {
  it("the harmful part is under the jump and narrower than a running jump crosses; normal bosses are untouched", () => {
    const f = minKit(2);
    const { g, boss } = f;
    expect(harmBand(g, boss)).toBeCloseTo(FAIR.sideBodyClear * g.env.jumpHeight, 5);
    const hw = harmHalfWidth(g, boss);
    expect(hw).toBeLessThan(boss.w * 0.4);
    // The crossing (both half-widths, both sides) fits in the time above the band at run speed, with room to spare.
    const above = Math.sqrt(1 - FAIR.sideBodyClear) * SIDE.jumpApexTime * (1 + 1 / Math.sqrt(SIDE.fallGravityMul));
    expect(2 * (hw + g.player.w * 0.4)).toBeCloseTo(g.env.runSpeed * above * FAIR.sideBodyCross, 5);
    // A boss of normal size against the same player, or one a floor jump already clears: no change.
    const small = minKit(0.8);
    expect(harmHalfWidth(small.g, small.boss)).toBe(Infinity);
    const able = bossFight("side", [{ untilHpPct: 0, attacks: [atk("enrage")], bark: "" }], { mut: (s) => (s.bosses[0]!.look.scale = 1) });
    expect(harmHalfWidth(able.g, able.boss)).toBe(Infinity);
    const flying = bossFight("side", [{ untilHpPct: 0, attacks: [atk("enrage")], bark: "" }], { flying: true, mut: (s) => (s.bosses[0]!.look.scale = 2) });
    expect(harmHalfWidth(flying.g, flying.boss)).toBe(Infinity);
  });

  for (const scale of [2, 2.5]) {
    it(`scale ${scale}: a running jump carries the player over a standing boss; walking into it hurts only under the old body rule`, () => {
      const over = play(minKit(scale), runJump(1, 0.6), 240);
      expect(over.crossed).toBe(true);
      expect(over.hurts).toBe(0);
      // A standing boss's body is no attack under FEEL.bossBodyInAttackOnly; under the old rule walking into it hurts.
      const RULE = FEEL as { bossBodyInAttackOnly: boolean };
      const was = RULE.bossBodyInAttackOnly;
      try {
        RULE.bossBodyInAttackOnly = true;
        expect(play(minKit(scale), () => ({ ...NO_INPUT, moveX: 1 }), 240).hurts).toBe(0);
        RULE.bossBodyInAttackOnly = false;
        expect(play(minKit(scale), () => ({ ...NO_INPUT, moveX: 1 }), 240).hurts).toBeGreaterThan(0);
      } finally {
        RULE.bossBodyInAttackOnly = was;
      }
    });
  }

  it("cornered by a boss that walks at the player, a jump gets out over it", () => {
    // The player waits at the left wall while the boss stalks in, then runs and jumps over it.
    const f = minKit(2, [atk("enrage")], "stalk");
    f.g.player.x = 2;
    let go = -1;
    const r = play(f, (ff, i) => {
      if (go < 0 && Math.abs(ff.boss.vx) < 0.01 && Math.abs(ff.boss.x - ff.g.player.x) < 6 && i > 60) go = i;
      return go < 0 ? NO_INPUT : runJump(1, 0.6)(ff);
    }, 600);
    expect(go).toBeGreaterThan(0);
    expect(r.crossed).toBe(true);
    expect(r.hurts).toBe(0);
  });
});

/** Patterns the oracle survives with the smallest kit against a boss twice the size. */
const PROVEN = ["charge", "slam", "dash_combo", "bomb_lob", "teleport_strike", "shield_phase", "sweep_melee"];

describe("boss dodge, tall boss, walk and one jump only", () => {
  for (const id of PROVEN) {
    it(`${id} at scale 2: the oracle survives several cycles`, () => {
      const f = minKit(2, attacksFor(id));
      const r = runOracle(f.g, f.boss, 1500);
      expect(r.attacks, `${id} attacked too rarely`).toBeGreaterThanOrEqual(3);
      expect(r.hurts, `${id}: oracle was hit (first at tick ${r.firstHurt})`).toBe(0);
    }, 120_000);
  }

  // FAIR.sideFanGap: without a dash or a double jump the fan leaves a gap a full jump puts the body in.
  for (const scale of [1, 2, 2.5]) {
    it(`fan at scale ${scale}: the oracle survives several cycles`, () => {
      const f = minKit(scale, attacksFor("fan"));
      const r = runOracle(f.g, f.boss, 1500);
      expect(r.attacks).toBeGreaterThanOrEqual(3);
      expect(r.hurts, `fan: oracle was hit (first at tick ${r.firstHurt})`).toBe(0);
      // Still a threat: standing still, well clear of the body, is hit by the shots.
      const still = minKit(scale, attacksFor("fan"));
      still.g.player.x = still.boss.x - 7;
      expect(play(still, () => NO_INPUT, 1500).hurts).toBeGreaterThan(0);
    }, 120_000);
  }

  // FAIR.sideStalkClear: a tall boss that walks at the player stops out of reach of its own sweep and burst.
  for (const id of ["sweep_melee", "shield_phase"]) {
    for (const scale of [2, 2.5]) {
      it(`${id} at scale ${scale}, the boss walking at the player: the oracle survives several cycles`, () => {
        const f = minKit(scale, attacksFor(id), "stalk");
        const r = runOracle(f.g, f.boss, 1500);
        expect(r.attacks).toBeGreaterThanOrEqual(3);
        expect(r.hurts, `${id}: oracle was hit (first at tick ${r.firstHurt})`).toBe(0);
      }, 120_000);
    }
  }
});

/**
 * FAIR.sideStalkClear must not make a boss harmless: a tall stalking boss whose only attack is sweep_melee still
 * reaches a player who stands still in the open (it keeps its distance only from a player with no room to step
 * back). This is also the fixture for a boss that would be trivial if it did not.
 */
describe("a tall stalking boss with only a sweep", () => {
  for (const scale of [2, 2.5]) {
    it(`scale ${scale}: still hits a player standing in the open`, () => {
      const f = minKit(scale, [atk("sweep_melee")], "stalk");
      const r = play(f, () => NO_INPUT, 1500);
      expect(r.hurts).toBeGreaterThan(0);
    });
  }
});

/**
 * Where the oracle's look-ahead is too short (a leap lands 0.6 s after its tell ends, beyond the plans it
 * compares), a plain rule a person would use proves the dodge instead.
 */
describe("scripted dodges, tall boss, walk and one jump only", () => {
  const arena = (f: Fight) => f.boss.boss!.arena ?? { x: 0, y: 0, w: f.g.area.w, h: f.g.area.h };
  const room = (f: Fight, x: number) => {
    const a = arena(f);
    return x - a.x > a.x + a.w - x ? -1 : 1;
  };
  for (const scale of [2, 2.5]) {
    it(`leap at scale ${scale}: run from the mark once it stops following you`, () => {
      const f = minKit(scale, [atk("leap")]);
      let leaps = 0;
      let was = false;
      const r = play(f, (ff) => {
        const tg = ff.boss.telegraphs[0];
        const air = ff.boss.boss!.pat.st === "air";
        if (air && !was) leaps++;
        was = air;
        if (tg && (air || tg.t >= 0.5)) return { ...NO_INPUT, moveX: room(ff, tg.x) };
        // Between leaps, keep off the walls (a mark by a wall leaves no way out), not walking into the boss.
        const a = arena(ff);
        const p = ff.g.player;
        const dir = room(ff, p.x);
        const wall = Math.min(p.x - a.x, a.x + a.w - p.x);
        const blocked = (ff.boss.x - p.x) * dir > 0 && Math.abs(ff.boss.x - p.x) - ff.boss.w / 2 < 2;
        return wall < 7 && !blocked ? { ...NO_INPUT, moveX: dir } : NO_INPUT;
      }, 1500);
      expect(leaps).toBeGreaterThanOrEqual(3);
      expect(r.hurts).toBe(0);
    });

    it(`laser_sweep at scale ${scale}: jump the low beam, stand under the high one`, () => {
      const f = minKit(scale, [atk("laser_sweep")]);
      const floor = f.boss.y;
      let low = 0;
      let wasLow = false;
      const r = play(f, (ff) => {
        const tg = ff.boss.telegraphs[0];
        const st = ff.boss.boss!.pat.st;
        const isLow = st === "tell" && !!tg && tg.y > floor - 1;
        if (isLow && !wasLow) low++;
        wasLow = isLow;
        if (isLow && tg!.t >= 0.8) return { ...NO_INPUT, buttons: Button.Jump };
        // Keep holding through the beam for the full arc.
        return st === "beam" && ff.g.player.vy < 0 ? { ...NO_INPUT, buttons: Button.Jump } : NO_INPUT;
      }, 1500);
      expect(low).toBeGreaterThanOrEqual(2);
      expect(r.hurts).toBe(0);
    });
  }
});

/**
 * Every pattern x scale x movement with the smallest kit. A gap listed here is one the oracle cannot dodge,
 * with the reason found (the stream doc has the analysis); anything else failing is a regression.
 */
const gaps = (why: string, keys: string[]) => Object.fromEntries(keys.map((k) => [k, why]));
const stalkAll = (id: string) => [1, 2, 2.5].map((s) => `${id}:${s}:stalk`);
export const KNOWN_GAPS: Record<string, string> = {
  ...gaps("fan with a walking boss: the oracle fails it at every size and with the full kit too", stalkAll("fan")),
  ...gaps("oracle: a leap lands 0.6 s after its tell, past the plans it compares (scripted dodge above)", [...stalkAll("leap"), "leap:1:stationary", "leap:2:stationary", "leap:2.5:stationary"]),
  ...gaps("oracle: does not time the jump over the knee-height beam (scripted dodge above)", [...stalkAll("laser_sweep"), "laser_sweep:1:stationary", "laser_sweep:2:stationary"]),
  ...gaps("oracle with a walking boss: fails at every size and with the full kit too (the dodge suite only has standing bosses)", [
    ...stalkAll("slam"), ...stalkAll("ring"), ...stalkAll("spiral"), ...stalkAll("bomb_lob"), "aimed_burst:1:stalk", "summon:1:stalk", "enrage:2:stalk",
  ]),
};

describe.runIf(process.env.GEN_DODGE_MATRIX === "1")("dodge matrix, smallest kit", () => {
  for (const id of Object.keys(BOSS_PATTERNS)) {
    for (const scale of [1, 2, 2.5]) {
      for (const mv of ["stationary", "stalk"]) {
        const key = `${id}:${scale}:${mv}`;
        it(key, () => {
          const f = minKit(scale, attacksFor(id), mv);
          const r = runOracle(f.g, f.boss, 1500);
          if (KNOWN_GAPS[key]) return;
          expect(r.hurts, `${key}: oracle was hit (first at tick ${r.firstHurt})`).toBe(0);
        }, 300_000);
      }
    }
  }
});
