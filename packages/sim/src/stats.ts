/**
 * Tier resolution: spec tiers through tuning.ts tables, region difficulty, the
 * game's difficulty setting and auto-balance multipliers. The only place spec
 * tiers become numbers.
 */
import {
  BOSS_DAMAGE, BOSS_HP, BOSS_TELL_TIME, DIFFICULTY_SETTING, ENEMY_AGGRO_RANGE, ENEMY_ATTACK_COOLDOWN,
  ENEMY_DAMAGE, ENEMY_HP, ENEMY_SPEED, ENEMY_TELL_TIME, FAIR, HAZARD_EASE, KNOCKBACK, MELEE_REACH, PLAYER_HP,
  PROJECTILE_SPEED, RANGED_RANGE, SIDE, SIM_HAZARD_EASE, TOP, WEAPON_COOLDOWN, WEAPON_DAMAGE, difficultyDamageMul,
  difficultyHpMul, t5, XP, type Boss, type Enemy, type GameSpec, type Weapon,
} from "@gen/spec";
import { FEEL } from "./feel";

export type Balance = Record<string, number>;

/** Product of the global key ("enemy.hp") and the per-id key ("<id>.hp"). */
export function bal(b: Balance | undefined, group: string, id: string, stat: string): number {
  if (!b) return 1;
  return (b[`${group}.${stat}`] ?? 1) * (b[`${id}.${stat}`] ?? 1);
}

export function setting(spec: GameSpec) {
  return DIFFICULTY_SETTING[spec.meta.difficulty] ?? DIFFICULTY_SETTING.standard;
}

/** Upgrade stat totals (percent for multiplicative stats, flat for counts). */
export type Mods = Record<string, number>;

export function computeMods(spec: GameSpec, upgrades: Record<string, number>): Mods {
  const m: Mods = {};
  for (const id in upgrades) {
    const u = spec.upgrades.find((x) => x.id === id);
    if (!u) continue;
    m[u.stat] = (m[u.stat] ?? 0) + u.amount * Math.min(upgrades[id]!, u.maxStacks);
  }
  return m;
}
export const pct = (m: Mods, k: string) => (m[k] ?? 0) / 100;

export function playerMaxHp(spec: GameSpec, mods: Mods): number {
  return Math.round(t5(PLAYER_HP, spec.player.hp) * setting(spec).playerHp * (1 + pct(mods, "max_hp")));
}

export function playerMoveSpeed(spec: GameSpec, mods: Mods): number {
  const base = spec.meta.view === "side" ? t5(SIDE.runSpeed, spec.player.speed) : t5(TOP.moveSpeed, spec.player.speed);
  return base * (1 + pct(mods, "move_speed"));
}

export interface EnemyStats {
  hp: number;
  dmg: number;
  speed: number;
  aggro: number;
  cooldown: number;
  tell: number;
  xp: number;
}

export function enemyStats(spec: GameSpec, e: Enemy, difficulty: number, b: Balance | undefined, buffPct = 0): EnemyStats {
  const s = setting(spec);
  return {
    hp: Math.max(1, Math.round(t5(ENEMY_HP, e.toughness) * difficultyHpMul(difficulty) * s.enemyHp * bal(b, "enemy", e.id, "hp"))),
    dmg: Math.max(1, Math.round(t5(ENEMY_DAMAGE, e.power) * difficultyDamageMul(difficulty) * s.enemyDamage * bal(b, "enemy", e.id, "damage"))),
    speed: t5(ENEMY_SPEED, e.speed) * (1 + buffPct / 100),
    aggro: t5(ENEMY_AGGRO_RANGE, e.aggression),
    cooldown: t5(ENEMY_ATTACK_COOLDOWN, e.aggression),
    tell: Math.max(FAIR.minTell, t5(ENEMY_TELL_TIME, e.aggression)),
    xp: t5(XP.perKill, e.toughness),
  };
}

export function bossMaxHp(spec: GameSpec, boss: Boss, difficulty: number, b: Balance | undefined): number {
  return Math.round(t5(BOSS_HP, boss.toughness) * difficultyHpMul(difficulty) * setting(spec).enemyHp * bal(b, "boss", boss.id, "hp"));
}

export function bossDamage(spec: GameSpec, boss: Boss, power: number, difficulty: number, b: Balance | undefined): number {
  return Math.max(1, Math.round(t5(BOSS_DAMAGE, power) * difficultyDamageMul(difficulty) * setting(spec).enemyDamage * bal(b, "boss", boss.id, "damage")));
}

export function hazardDamage(spec: GameSpec, maxHp: number, b: Balance | undefined): number {
  const eased = (spec.meta.sim ?? 1) >= SIM_HAZARD_EASE ? Math.min(1, Math.max(HAZARD_EASE.floor, b?.[HAZARD_EASE.key] ?? 1)) : 1;
  return Math.max(1, Math.round(maxHp * FEEL.hazardDamagePct * eased));
}

export const bossTell = (speed: number) => Math.max(FAIR.minTell, t5(BOSS_TELL_TIME, speed));

/** Enemy projectiles never outrun the player by more than FAIR.maxProjectileSpeedRatio. */
export function fairShotSpeed(spec: GameSpec, want: number): number {
  const ps = spec.meta.view === "side" ? t5(SIDE.runSpeed, spec.player.speed) : t5(TOP.moveSpeed, spec.player.speed);
  return Math.min(want, ps * FAIR.maxProjectileSpeedRatio);
}

export interface WeaponStats {
  dmg: number;
  cd: number;
  reach: number;
  range: number;
  speed: number;
  kb: number;
  count: number;
  spread: number;
  pierce: number;
  bounce: number;
  homing: boolean;
  arc: boolean;
  element: string;
  area: number;
}

export function weaponStats(spec: GameSpec, w: Weapon, mods: Mods, b: Balance | undefined): WeaponStats {
  const area = 1 + pct(mods, "area");
  return {
    dmg: t5(WEAPON_DAMAGE, w.damage) * (1 + pct(mods, "damage")) * bal(b, "player", w.id, "damage"),
    cd: t5(WEAPON_COOLDOWN, w.speed) / (1 + pct(mods, "attack_speed")),
    reach: t5(MELEE_REACH, w.range) * area,
    range: t5(RANGED_RANGE, w.range),
    speed: PROJECTILE_SPEED,
    kb: t5(KNOCKBACK, w.knockback),
    count: w.count + (w.kind === "ranged_shot" || w.kind === "ranged_charge" || w.kind === "auto_shot" || w.kind === "orbit" ? Math.round(mods.projectile_count ?? 0) : 0),
    spread: w.spread,
    pierce: w.pierce + Math.round(mods.pierce ?? 0),
    bounce: w.bounce,
    homing: w.homing,
    arc: w.arc,
    element: w.element,
    area,
  };
}
