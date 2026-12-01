/**
 * Tier tables and movement constants.
 *
 * These are the hand-tuned numbers every game inherits. Models write tiers
 * (1..5); these tables turn them into real values. The simulation and the
 * world generators both import from here so that generated geometry always
 * fits what the player can actually do.
 *
 * Units: tiles and seconds. One tick is 1/60 s.
 */
import type { Player } from "./spec";

const tier = <T>(table: readonly T[], t: number): T => table[Math.max(1, Math.min(5, Math.round(t))) - 1]!;

/* -------------------------------------------------------------- side view */

export const SIDE = {
  /** Player collider in tiles. */
  bodyW: 0.7,
  bodyH: 1.5,
  runSpeed: [6.0, 7.0, 8.0, 9.0, 10.0],
  /** Seconds to reach full speed on the ground, and to stop. */
  accelTime: 0.09,
  decelTime: 0.07,
  /** Fraction of ground acceleration available in the air. */
  airControl: 0.7,
  jumpHeight: [2.6, 3.1, 3.6, 4.1, 4.6],
  /** Seconds from take-off to apex. */
  jumpApexTime: 0.4,
  /** Gravity multiplier while falling: a snappier arc than a pure parabola. */
  fallGravityMul: 1.6,
  /** Upward speed is multiplied by this when jump is released early. */
  jumpCutMul: 0.45,
  maxFallSpeed: 24,
  /** Grace after walking off a ledge during which a jump still works. */
  coyoteTime: 0.1,
  /** A jump pressed this long before landing still fires. */
  jumpBufferTime: 0.12,
  /** Low gravity window near the apex while jump is held, for control. */
  apexHangMul: 0.55,
  apexHangSpeed: 2.2,
  doubleJumpMul: 0.85,
  dashSpeed: 24,
  dashTime: 0.17,
  dashCooldown: 0.55,
  wallSlideSpeed: 4,
  wallJumpX: 8.5,
  wallJumpLock: 0.14,
  glideFallSpeed: 3,
  groundPoundSpeed: 30,
  /** Pixels-of-forgiveness, in tiles: nudge around a corner the head clips. */
  cornerCorrection: 0.25,
  climbSpeed: 4.5,
  /** Seconds of invulnerability after being hurt. */
  hurtInvuln: 1.0,
} as const;

/* --------------------------------------------------------------- top view */

export const TOP = {
  bodyW: 0.7,
  bodyH: 0.6,
  /** Drawn height of a standing character in tiles (for hit shapes and sorting). */
  tall: 1.5,
  moveSpeed: [4.5, 5.25, 6.0, 6.75, 7.5],
  accelTime: 0.07,
  decelTime: 0.06,
  dashSpeed: 20,
  dashTime: 0.2,
  dashCooldown: 0.7,
  sprintMul: 1.45,
  hurtInvuln: 0.8,
} as const;

/* ----------------------------------------------------------------- combat */

export const PLAYER_HP = [60, 80, 100, 130, 160];
export const WEAPON_DAMAGE = [8, 12, 16, 22, 30];
/** Seconds between attacks by speed tier. */
export const WEAPON_COOLDOWN = [0.7, 0.5, 0.38, 0.28, 0.2];
export const MELEE_REACH = [1.0, 1.3, 1.6, 2.0, 2.5];
export const RANGED_RANGE = [6, 8, 10, 13, 16];
export const PROJECTILE_SPEED = 14;
export const KNOCKBACK = [2, 4, 6, 9, 12];

export const ENEMY_HP = [16, 30, 50, 80, 130];
export const ENEMY_DAMAGE = [6, 10, 15, 20, 28];
/** Enemy speed in tiles per second by tier. */
export const ENEMY_SPEED = [2.1, 3.0, 3.9, 4.8, 6.0];
export const ENEMY_AGGRO_RANGE = [5, 6.5, 8, 10, 12];
/** Seconds between an enemy's attacks by aggression tier. */
export const ENEMY_ATTACK_COOLDOWN = [3.2, 2.5, 1.9, 1.4, 1.0];
/** Minimum warning before an enemy attack lands, by aggression tier. */
export const ENEMY_TELL_TIME = [0.9, 0.75, 0.6, 0.5, 0.42];

export const BOSS_HP = [400, 600, 850, 1150, 1500];
export const BOSS_DAMAGE = [10, 14, 18, 24, 30];
/** Warning time before a boss attack lands, by the attack's speed tier. Never below the floor. */
export const BOSS_TELL_TIME = [1.1, 0.9, 0.75, 0.6, 0.5];
export const FAIR = {
  /** No attack may land with less warning than this. */
  minTell: 0.4,
  /** Enemy projectiles may not exceed this multiple of the player's move speed. */
  maxProjectileSpeedRatio: 1.6,
  /** Every boss attack is followed by at least this long with no new attack. */
  minRecovery: 0.5,
  /** Projectile walls must leave a gap at least this many player-widths wide. */
  minGapBodies: 2.2,
  /** Max live minions a boss may have. */
  maxMinions: 4,
} as const;

/** Enemy stat multiplier for region difficulty 1..10. */
export const difficultyHpMul = (d: number) => 0.8 + 0.12 * (clampD(d) - 1);
export const difficultyDamageMul = (d: number) => 0.85 + 0.07 * (clampD(d) - 1);
const clampD = (d: number) => Math.max(1, Math.min(10, d));

/** Multiplier applied by the game's overall difficulty setting. */
export const DIFFICULTY_SETTING = {
  relaxed: { enemyHp: 0.8, enemyDamage: 0.6, playerHp: 1.25 },
  standard: { enemyHp: 1, enemyDamage: 1, playerHp: 1 },
  tough: { enemyHp: 1.2, enemyDamage: 1.3, playerHp: 0.9 },
} as const;

export const XP = {
  /** XP needed to go from level n to n+1. */
  next: (level: number) => Math.round(20 + 12 * (level - 1) ** 1.4),
  /** XP an enemy gives by toughness tier. */
  perKill: [2, 4, 7, 11, 18],
} as const;

/* -------------------------------------------------------- derived helpers */

export const t5 = tier;

export interface SideEnvelope {
  runSpeed: number;
  jumpHeight: number;
  /** Gravity while rising, tiles/s^2. */
  gravity: number;
  jumpSpeed: number;
  /** Horizontal distance of a full-speed jump that lands at take-off height. */
  jumpDistance: number;
  /** Highest ledge reachable with every vertical ability the player has. */
  maxClimb: number;
  /** Widest gap crossable with every horizontal ability the player has. */
  maxGap: number;
  dashDistance: number;
}

/**
 * What a side-view player can physically do, given their tiers and abilities.
 * Generators must keep required jumps within about 80% of these numbers.
 */
export function sideEnvelope(player: Pick<Player, "speed" | "jump">, abilities: readonly string[]): SideEnvelope {
  const runSpeed = tier(SIDE.runSpeed, player.speed);
  const jumpHeight = tier(SIDE.jumpHeight, player.jump);
  const gravity = (2 * jumpHeight) / SIDE.jumpApexTime ** 2;
  const jumpSpeed = (2 * jumpHeight) / SIDE.jumpApexTime;
  const fallTime = Math.sqrt((2 * jumpHeight) / (gravity * SIDE.fallGravityMul));
  const airTime = SIDE.jumpApexTime + fallTime;
  const jumpDistance = runSpeed * airTime;
  const dashDistance = SIDE.dashSpeed * SIDE.dashTime;
  const has = (a: string) => abilities.includes(a);
  let maxClimb = jumpHeight;
  let maxGap = jumpDistance;
  if (has("double_jump")) {
    maxClimb += jumpHeight * SIDE.doubleJumpMul;
    maxGap += runSpeed * airTime * 0.8;
  }
  if (has("dash")) maxGap += dashDistance;
  if (has("glide")) maxGap += runSpeed * 0.8;
  return { runSpeed, jumpHeight, gravity, jumpSpeed, jumpDistance, maxClimb, maxGap, dashDistance };
}
