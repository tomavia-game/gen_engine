/** Helpers for boss patterns: damage and tell timing from tiers, capped minions. */
import { FAIR, SIDE, type Boss, type BossAttack } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import type { Game } from "../game";
import { bal, bossDamage, bossTell } from "../stats";
import { regionDifficulty, spawnEnemy } from "../spawn";
import { startTell } from "../ai/helpers";
import type { Telegraph } from "@gen/spec";
import { FEEL } from "../feel";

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

/** startTell for bosses, with the attack's tell time. */
export function bossTellStart(g: Game, b: Entity, atk: BossAttack, shape: Telegraph["shape"], x: number, y: number, r: number, w: number, dir: number, mul = 1): Tell {
  return startTell(b, g, atk.pattern, shape, x, y, r, w, dir, atkTell(b, atk, mul));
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
    // `<boss>.minions` (verify's human stage, study issue #52) softens this boss's summons alone, their health and
    // damage (minions that hold a shield up make the fight long, as well as costly). Archetypes that keep their
    // contact damage aside (flyer, charger, hopper, ...) restore it after a stagger, so the factor goes on that copy
    // too, or it would hold only until the minion's first stagger. Absent the key nothing changes.
    const mk = bal(g.balance, "boss", b.ref, "minions");
    if (mk !== 1) {
      m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp * mk));
      m.dmg = Math.max(1, Math.round(m.dmg * mk));
      if (typeof m.ai.contact === "number" && m.ai.contact > 0) m.ai.contact = Math.max(1, Math.round(m.ai.contact * mk));
    }
    b.boss!.minions.push(m.id);
    m.ai.boss = b.id;
  }
  return m;
}

/** Bosses move a little faster when enraged. */
export const bossSpeed = (b: Entity) => (b.ai.speed as number) * (b.boss!.enraged ? 1.3 : 1);

/**
 * The body floors as plain numbers, for tools that read a stored spec without a running game (the inventory
 * of stored games they change, packages/verify/scripts/floor-inventory.ts): the harm band above the feet of a
 * grounded side-view boss of height `h` against a player who jumps `jumpHeight`, Infinity when not tall.
 */
export function bodyBand(h: number, jumpHeight: number): number {
  // A boss a floor jump already clears with room to spare is left exactly as it was.
  if (h * 0.9 <= FAIR.sideBodyTall * jumpHeight) return Infinity;
  return Math.min(h, FAIR.sideBodyClear * jumpHeight);
}

/** The harmful half-width of a body of width `w` with band `band` (finite), Infinity when already narrow enough. */
export function bodyHalfWidth(w: number, band: number, jumpHeight: number, runSpeed: number, playerW: number): number {
  // Seconds of a full jump spent above the band: the rise and the (faster) fall, apex hang left out.
  const above = Math.sqrt(Math.max(0, 1 - band / jumpHeight));
  const air = SIDE.jumpApexTime * above * (1 + 1 / Math.sqrt(SIDE.fallGravityMul));
  const half = (runSpeed * air * FAIR.sideBodyCross) / 2 - playerW * 0.4;
  return half < w * 0.4 ? Math.max(0, half) : Infinity;
}

/**
 * Side view, a boss on the ground: how high above its feet its body harms on contact (FAIR.sideBodyClear of
 * the player's jump height, at most its own height). Infinity elsewhere: the whole body harms.
 */
export function harmBand(g: Game, b: Entity): number {
  if (!g.side || b.kind !== "boss" || !b.gravity) return Infinity;
  return bodyBand(b.h, g.env.jumpHeight);
}

/**
 * Side view, a tall boss on the ground (finite `harmBand`): how far from its centre its body harms on contact,
 * so that a running floor jump crosses the harmful part while the feet are above the band (FAIR.sideBodyCross
 * of that distance; the player's own half-width counted). Infinity when the body is not tall or is already narrow
 * enough, so other bosses are left exactly as they were.
 */
export function harmHalfWidth(g: Game, b: Entity): number {
  const band = harmBand(g, b);
  if (band === Infinity) return Infinity;
  return bodyHalfWidth(b.w, band, g.env.jumpHeight, g.env.runSpeed, g.player.w);
}

/** The warning of a body charge in side view: as tall as what will harm, sitting on the boss's feet. */
export function chargeBand(g: Game, b: Entity, centre: number): { w: number; y: number } {
  if (!g.side) return { w: b.w, y: centre };
  const band = harmBand(g, b);
  return band < b.h * 0.9 ? { w: band, y: b.y - band / 2 } : { w: b.h * 0.9, y: centre };
}

/**
 * What the boss's body deals when none of its body attacks is striking. The old rule: `contact`, in every state
 * but dormant and intro. With FEEL.bossBodyInAttackOnly: nothing, since a body at rest shows no tell. Every write
 * that puts a boss's body back at rest goes through this, so the switch off is the old behaviour exactly.
 */
export const restContact = (b: Entity): number => (FEEL.bossBodyInAttackOnly ? 0 : b.boss!.contact);

/**
 * The body itself strikes: called by a pattern marked `body` in boss/registry.ts once its tell has run
 * (tellReady), for the active part of the attack only; the pattern returns the body to restContact after it.
 */
export function bodyStrike(g: Game, b: Entity, atk: BossAttack): void {
  b.dmg = atkDamage(g, b, atk);
}
