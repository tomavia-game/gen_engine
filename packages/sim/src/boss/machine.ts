/**
 * The boss phase machine.
 *
 * dormant -> intro -> (idle -> attack)* with transitions between phases -> dead.
 * - Phases end at their `untilHpPct`; a phase change is invulnerable, cancels
 *   the current attack and the boss's projectiles, and has its own hit-stop.
 *   During the intro and a phase change the boss's body does no contact damage.
 * - Under the body rule (helpers bodyRule: the game's spec.meta.sim >= SIM_BOSS_BODY) the body hurts only while
 *   a `body` pattern strikes (registry.ts); in every other state it is harmless and passable (updateBoss enforces
 *   it after each tick). A game without meta.sim plays the old rule.
 * - After every attack the boss recovers for at least FAIR.minRecovery.
 * - Every attack telegraphs through the pattern helpers (FAIR.minTell).
 * - Minions are capped at FAIR.maxMinions (boss/helpers spawnMinion).
 * - The arena (the boss's room, else a box around it) locks the camera and
 *   keeps the player inside while the fight runs.
 */
import { ENEMY_SPEED, FAIR, Flag, SIM_BOSS_CALM, SIM_BOSS_ROOM, t5, type BossAttack } from "@gen/spec";
import type { Entity } from "../entity";
import { setAnim, setFlag, Team } from "../entity";
import { FEEL } from "../feel";
import { shieldTick } from "./patterns/shield_phase";
import type { Game } from "../game";
import { bossMaxHp, fairShotSpeed } from "../stats";
import { regionDifficulty, spawnPickup } from "../spawn";
import { MASK } from "../world/grid";
import { clearTells, sense } from "../ai/helpers";
import { enemyPhysics } from "../ai/kernel";
import { patternFor } from "./registry";
import { BOSS_MOVES } from "./movement";
import { atkDamage, bodyRule, bossDef, restContact } from "./helpers";
import { kill } from "../combat/damage";
import { memory } from "../area";
import { pct } from "../stats";

/** A boss's collider (w, h) in tiles for its look.scale. */
export const bossSize = (side: boolean, scale: number): [number, number] => [(side ? 2 : 1.8) * scale, (side ? 2.6 : 1.4) * scale];

export function spawnBoss(g: Game, ref: string, x: number, y: number): Entity | null {
  const def = g.spec.bosses.find((b) => b.id === ref);
  if (!def) {
    g.warnOnce(`boss:${ref}`, `unknown boss "${ref}" skipped`);
    return null;
  }
  const sc = def.look.scale ?? 1;
  const [bw, bh] = bossSize(g.side, sc);
  const e = g.newEntity("boss", ref, x, y, bw, bh);
  e.team = Team.Hostile;
  e.hp = e.maxHp = bossMaxHp(g.spec, def, regionDifficulty(g), g.balance);
  e.scale = sc;
  e.kbResist = 1;
  e.heavy = true;
  e.arch = "boss";
  e.gravity = g.side && !def.flying;
  e.mask = def.flying ? MASK.flyer : MASK.walker;
  e.flags |= Flag.Hostile | Flag.Elite;
  if (def.flying) setFlag(e, Flag.Flying, true);
  e.shotSpeed = fairShotSpeed(g.spec, FEEL.enemyProjectileSpeed * 1.1);
  e.ai.speed = t5(ENEMY_SPEED, 2);
  const contact = atkDamage(g, e, { pattern: "charge", power: 2, speed: 3, element: "none", minion: "" });
  // Harmless until it fights: dormant and through its intro (at least FAIR.minTell), the body does no contact
  // damage and no knockback. A boss that appears where the player stands (one held back until the last wave,
  // #68) cannot hit on the frame it appears. The intro's end restores `contact`.
  e.dmg = 0;
  e.boss = {
    st: "dormant", t: 0, phase: 0, atk: -1, last: -1, rec: 0, pat: {}, minions: [], invuln: true, arena: null,
    homeX: x, homeY: y, enraged: false, contact,
  };
  return e;
}

function attacks(g: Game, b: Entity): BossAttack[] {
  return bossDef(g, b).phases[b.boss!.phase]!.attacks;
}

/**
 * After a save is loaded into a game whose balance multipliers differ from the one that saved it
 * (auto-balance measures fights from a save made as the boss appeared): each boss's maximum
 * health follows this game's multipliers, keeping the fraction it had left. A no-op when they match.
 */
export function rebalanceBosses(g: Game): void {
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "boss" || !e.boss || e.maxHp <= 0) continue;
    const def = g.spec.bosses.find((b) => b.id === e.ref);
    if (!def) continue;
    // Contact damage follows the damage multiplier as attacks do (they read it when they strike).
    const contact = atkDamage(g, e, { pattern: "charge", power: 2, speed: 3, element: "none", minion: "" });
    if (e.boss.contact !== contact) {
      if (e.dmg === e.boss.contact) e.dmg = contact;
      e.boss.contact = contact;
    }
    const want = bossMaxHp(g.spec, def, regionDifficulty(g), g.balance);
    if (want === e.maxHp) continue;
    e.hp = Math.max(e.hp > 0 ? 1 : 0, Math.round((e.hp * want) / e.maxHp));
    e.maxHp = want;
    const sb = g.d.state.boss;
    if (sb && sb.ref === e.ref) {
      sb.hp = e.hp;
      sb.maxHp = e.maxHp;
    }
  }
}

export function startFight(g: Game, e: Entity): void {
  const b = e.boss!;
  const def = bossDef(g, e);
  b.st = "intro";
  b.t = 0;
  b.invuln = true;
  g.d.bossId = e.id;
  const room = g.area.rooms.find((r) => e.x >= r.rect.x && e.x <= r.rect.x + r.rect.w && e.y - 0.1 >= r.rect.y && e.y - 0.1 <= r.rect.y + r.rect.h);
  if (room) b.arena = { ...room.rect };
  else {
    const w = Math.min(g.area.w, 26);
    const h = Math.min(g.area.h, 16);
    b.arena = { x: Math.max(0, Math.min(g.area.w - w, e.x - w / 2)), y: Math.max(0, Math.min(g.area.h - h, e.y - h / 2)), w, h };
  }
  const s = g.d.state;
  // A boss that kept its damage across a fall (#125) wakes in the phase it was in.
  s.boss = { ref: e.ref, name: def.name, title: def.title, hp: e.hp, maxHp: e.maxHp, phase: b.phase + 1, phases: def.phases.length };
  s.music = g.spec.look.music.boss;
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
  g.emit({ t: "boss", ref: e.ref, state: "intro", phase: 1, bark: def.intro });
  g.emit({ t: "banner", text: def.name, sub: def.title });
  g.shake(0.25);
  applyPassives(g, e);
  g.signal("boss_phase", e.ref, 1);
}

function applyPassives(g: Game, e: Entity): void {
  const b = e.boss!;
  b.enraged = false;
  e.speedMul = 1;
  for (const atk of attacks(g, e)) {
    const m = patternFor(atk.pattern);
    if (m.passive) m.apply?.(e, atk, g);
  }
  setFlag(e, Flag.Enraged, b.enraged);
}

function endAttack(g: Game, e: Entity): void {
  const b = e.boss!;
  if (b.atk >= 0) {
    const atk = attacks(g, e)[b.atk];
    if (atk) patternFor(atk.pattern).end?.(e, atk, g);
  }
  b.atk = -1;
  clearTells(e);
  e.dmg = restContact(g, e);
}

function chooseAttack(g: Game, e: Entity): boolean {
  const b = e.boss!;
  const list = attacks(g, e);
  const usable: number[] = [];
  for (let i = 0; i < list.length; i++) {
    const m = patternFor(list[i]!.pattern);
    if (m.passive || (m.canStart && !m.canStart(e, list[i]!, g))) continue;
    usable.push(i);
  }
  if (!usable.length) return false;
  let pick = usable[Math.floor(g.rand() * usable.length)]!;
  if (pick === b.last && usable.length > 1) pick = usable[(usable.indexOf(pick) + 1 + Math.floor(g.rand() * (usable.length - 1))) % usable.length]!;
  b.atk = pick;
  b.last = pick;
  b.st = "attack";
  b.t = 0;
  b.pat = {};
  patternFor(list[pick]!.pattern).start(e, list[pick]!, g);
  return true;
}

export function updateBoss(g: Game, e: Entity): void {
  const b = e.boss!;
  const dt = g.dt;
  e.armedT -= dt;
  b.t += dt;
  sense(e, g);
  const calm = (g.spec.meta.sim ?? 1) >= SIM_BOSS_CALM;
  switch (b.st) {
    case "dormant": {
      b.invuln = true;
      // Dormant and through its intro the body is harmless, without condition (FAIR.minTell, #68 and review B1):
      // this is the one place the rule lives with the intro below; SIM_BOSS_CALM (simulation version 3) governs phase changes only.
      e.dmg = 0;
      setAnim(e, "idle");
      const p = g.player;
      const ownRoom = g.side && e.room !== "" && (g.spec.meta.sim ?? 1) >= SIM_BOSS_ROOM;
      const near = !ownRoom && Math.hypot(p.x - e.x, p.y - e.y) < FEEL.bossWakeRange;
      if (p.alive && (near || (e.room !== "" && e.room === g.d.state.roomId))) startFight(g, e);
      break;
    }
    case "intro":
      b.invuln = true;
      // The intro hurts nobody: the boss's body is harmless until it fights (research note 7.3 #5), at least FAIR.minTell.
      e.dmg = 0;
      e.vx = 0;
      e.facing = e.ai.pdx >= 0 ? 1 : -1;
      setAnim(e, "tell");
      if (b.t >= Math.max(FEEL.bossIntroTime, FAIR.minTell)) {
        b.st = "idle";
        b.invuln = false;
        b.rec = 0.6;
        e.dmg = restContact(g, e);
      }
      break;
    case "transition":
      b.invuln = true;
      if (calm) e.dmg = 0;
      e.vx = 0;
      if (!g.side || !e.gravity) e.vy = 0;
      setAnim(e, "hurt");
      if (b.t >= FEEL.bossTransitionTime) {
        b.st = "idle";
        b.invuln = false;
        b.rec = 0.5;
        if (calm) e.dmg = restContact(g, e);
      }
      break;
    case "idle":
      (BOSS_MOVES[bossDef(g, e).movement] ?? BOSS_MOVES.stalk!)(e, g);
      b.rec -= dt;
      if (b.rec <= 0 && g.player.alive && !chooseAttack(g, e)) b.rec = 0.5;
      break;
    case "attack": {
      const atk = attacks(g, e)[b.atk];
      const done = !atk || patternFor(atk.pattern).update(e, atk, g);
      if (done) {
        endAttack(g, e);
        b.st = "idle";
        b.rec = Math.max(FAIR.minRecovery, FEEL.bossBaseRecovery * (b.enraged ? 0.7 : 1));
      }
      break;
    }
  }
  // A boss's body is not an attack: outside a body pattern's strike it shows no tell, so it does not hurt,
  // whatever a pattern or movement left in e.dmg this tick. contactDamage runs after every entity has moved.
  if (bodyRule(g) && !bodyAttacking(g, e)) e.dmg = 0;
  setFlag(e, Flag.Invulnerable, b.invuln);
  setFlag(e, Flag.Enraged, b.enraged);
  enemyPhysics(g, e, false);
  if (b.arena && b.st !== "dormant") {
    const a = b.arena;
    e.x = Math.max(a.x + e.w / 2, Math.min(a.x + a.w - e.w / 2, e.x));
  }
  const s = g.d.state;
  if (s.boss && g.d.bossId === e.id) s.boss.hp = Math.max(0, Math.ceil(e.hp));
}

/** Is the boss inside an attack whose body is the damage (registry `body`)? The pattern itself times the strike. */
function bodyAttacking(g: Game, e: Entity): boolean {
  const b = e.boss!;
  if (b.st !== "attack" || b.atk < 0) return false;
  const atk = attacks(g, e)[b.atk];
  return !!atk && !!patternFor(atk.pattern).body;
}

/** Called by the damage pipeline after hp changed. Returns true when the boss should die. */
export function bossDamaged(g: Game, e: Entity): boolean {
  const b = e.boss!;
  const def = bossDef(g, e);
  if (b.st === "dormant") startFight(g, e);
  const last = def.phases.length - 1;
  if (b.phase < last && (e.hp / e.maxHp) * 100 <= def.phases[b.phase]!.untilHpPct) {
    if (e.hp <= 0) e.hp = 1;
    enterPhase(g, e, b.phase + 1);
    return false;
  }
  return e.hp <= 0;
}

export function enterPhase(g: Game, e: Entity, n: number): void {
  const b = e.boss!;
  const def = bossDef(g, e);
  endAttack(g, e);
  b.phase = n;
  b.st = "transition";
  b.t = 0;
  b.invuln = true;
  b.last = -1;
  clearBossShots(g, e);
  applyPassives(g, e);
  g.hitstop(FEEL.hitstopBossPhase);
  g.shake(FEEL.shakeBossPhase);
  g.emit({ t: "flash", color: "#ffffff" });
  g.emit({ t: "boss", ref: e.ref, state: "phase", phase: n + 1, bark: def.phases[n]!.bark });
  if (g.d.state.boss) g.d.state.boss.phase = n + 1;
  g.signal("boss_phase", e.ref, n + 1);
}

function clearBossShots(g: Game, e: Entity): void {
  for (const x of g.d.state.entities as Entity[]) {
    if (x.kind === "projectile" && x.proj && x.proj.owner === e.id && x.team === Team.Hostile) g.remove(x);
  }
}

export function bossDefeated(g: Game, e: Entity): void {
  const b = e.boss!;
  const def = bossDef(g, e);
  endAttack(g, e);
  b.st = "dead";
  clearBossShots(g, e);
  for (const id of b.minions as number[]) {
    const m = g.get(id);
    if (m && m.alive) kill(g, m, 0);
  }
  g.emit({ t: "boss", ref: e.ref, state: "defeated", phase: b.phase + 1, bark: def.defeat });
  g.hitstop(FEEL.hitstopBossDeath);
  g.shake(FEEL.shakeBossDeath);
  g.slowMo(FEEL.bossDeathSlow, FEEL.bossDeathSlowTime);
  g.emit({ t: "flash", color: "#ffffff" });
  const luck = 1 + pct(g.mods, "luck");
  for (const d of def.drops) if (g.rand() < d.chance * luck) spawnPickup(g, d.item, e.x, g.side ? e.y - 0.5 : e.y, 1);
  if (e.uid) memory(g, g.area.id).gone.push(e.uid);
  g.d.state.stats.kills++;
  if (!g.d.bossesDown.includes(e.ref)) g.d.bossesDown.push(e.ref);
  g.d.killsBy[e.ref] = (g.d.killsBy[e.ref] ?? 0) + 1;
  if (g.d.state.boss) g.d.state.boss.hp = 0;
  g.d.bossDoneT = 2.5;
  g.signal("boss_defeated", e.ref, 0);
}

/**
 * Player died mid-fight: put the boss back to sleep at full health, for a clean retry. #125: when the boss's
 * area is still running its waves (a survivor arena), the waves are not restarted by a fall, so the boss keeps
 * the damage done (and its phase) too; resetting the boss alone made it one fight per life against waves
 * that kept climbing.
 */
export function resetBoss(g: Game): void {
  const e = g.d.bossId ? g.get(g.d.bossId) : undefined;
  if (!e || !e.boss || !e.alive) return;
  const b = e.boss;
  const keep = !!g.d.wave && g.d.wave.region === g.area.regionId;
  const hp = e.hp;
  const phase = b.phase;
  endAttack(g, e);
  clearBossShots(g, e);
  for (const id of b.minions as number[]) {
    const m = g.get(id);
    if (m) g.remove(m);
  }
  b.minions = [];
  b.st = "dormant";
  // endAttack above restored contact; a dormant boss (and its second intro) is harmless again.
  e.dmg = 0;
  // A shield raised before the player died must not outlive the fight (its pylons crumble).
  shieldTick(e, g);
  b.phase = 0;
  b.t = 0;
  b.invuln = true;
  b.enraged = false;
  e.speedMul = 1;
  e.hp = e.maxHp;
  e.x = b.homeX;
  e.y = b.homeY;
  e.vx = e.vy = 0;
  if (keep) {
    e.hp = hp;
    b.phase = phase;
  }
  g.d.bossId = 0;
  g.d.state.boss = null;
  g.d.state.music = g.spec.look.music.explore;
}
