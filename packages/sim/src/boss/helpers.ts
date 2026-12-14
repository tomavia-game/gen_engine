/** Helpers for boss patterns: damage and tell timing from tiers, capped minions. */
import { FAIR, type Boss, type BossAttack } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import type { Game } from "../game";
import { bal, bossDamage, bossTell } from "../stats";
import { regionDifficulty, spawnEnemy } from "../spawn";
import { startTell } from "../ai/helpers";
import type { Telegraph } from "@gen/spec";

export function bossDef(g: Game, b: Entity): Boss {
  return g.spec.bosses.find((x) => x.id === b.ref)!;
}

/** Damage of one hit of this attack (BOSS_DAMAGE by power, region, difficulty, balance). */
export function atkDamage(g: Game, b: Entity, atk: BossAttack): number {
  return bossDamage(g.spec, bossDef(g, b), atk.power, regionDifficulty(g), g.balance);
}

/** Tell time for this attack (BOSS_TELL_TIME by speed), shortened a little when enraged, never below FAIR.minTell. */
export function atkTell(b: Entity, atk: BossAttack, mul = 1): number {
  return Math.max(FAIR.minTell, bossTell(atk.speed) * mul * (b.boss!.enraged ? 0.85 : 1));
}

/** Telegraph shapes that mark ground the attack will land on (as opposed to a direction or a ring of shots). */
export const AREA_SHAPES: ReadonlySet<string> = new Set(["circle", "rect"]);

/**
 * startTell for bosses, with the attack's tell time. An area marker (circle, rect) shows for at
 * least FAIR.minAreaTell: big area attacks need longer to read than a swipe (research note 7.3 #2).
 * `area` forces that floor for every telegraph of a volley that marks an area anywhere.
 */
export function bossTellStart(g: Game, b: Entity, atk: BossAttack, shape: Telegraph["shape"], x: number, y: number, r: number, w: number, dir: number, mul = 1, area = AREA_SHAPES.has(shape)): Tell {
  const dur = atkTell(b, atk, mul);
  return startTell(b, g, atk.pattern, shape, x, y, r, w, dir, area ? Math.max(FAIR.minAreaTell, dur) : dur);
}

/** Live minions of this boss. */
export function minionCount(g: Game, b: Entity): number {
  const list = b.boss!.minions as number[];
  for (let i = list.length - 1; i >= 0; i--) if (!g.get(list[i]!)) list.splice(i, 1);
  return list.length;
}

/** Spawn a minion unless the boss already has FAIR.maxMinions alive. */
export function spawnMinion(g: Game, b: Entity, ref: string, x: number, y: number): Entity | null {
  if (minionCount(g, b) >= FAIR.maxMinions) return null;
  const m = spawnEnemy(g, ref, x, y, true);
  if (m) {
    // A boss's summons hit as part of its fight: the fight's damage multiplier (auto-balance) covers them,
    // or balancing a boss that summons gunmen could never bring the fight's damage into its window.
    m.dmg = Math.max(1, Math.round(m.dmg * bal(g.balance, "boss", b.ref, "damage")));
    b.boss!.minions.push(m.id);
    m.ai.boss = b.id;
  }
  return m;
}

/** Bosses move a little faster when enraged. */
export const bossSpeed = (b: Entity) => (b.ai.speed as number) * (b.boss!.enraged ? 1.3 : 1);
