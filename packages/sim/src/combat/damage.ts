/**
 * The damage pipeline. Every source of harm (weapons, projectiles, contact,
 * areas, hazards, status ticks) goes through `damage` or `hurtPlayer`, which
 * apply invulnerability, shields, blocking, armour, crits, knockback,
 * stagger, status effects, feel (hit-stop, shake) and events, then `kill`.
 */
import { harmBand, harmHalfWidth } from "../boss/helpers";
import { Flag, SIDE, TOP } from "@gen/spec";
import type { Entity } from "../entity";
import { hasFlag, setAnim, Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { pct } from "../stats";
import { ELEMENT_IMPLS } from "./elements";
import { bossDamaged, bossDefeated } from "../boss/machine";
import { archetypeFor } from "../ai/registry";
import { objectBroken } from "../objects";
import { onEnemyKilled } from "../logic/progression";
import { playerDie } from "../modes";
import { memory } from "../area";

export interface HitOpts {
  /** Entity id of the attacker (0 for the world). */
  source: number;
  element: string;
  /** Knockback speed (tiles/s) before resistances. */
  kb: number;
  /** Direction the target is pushed (unit vector, or 0,0). */
  dirX: number;
  dirY: number;
  crit?: boolean;
  kind?: "melee" | "shot" | "contact" | "area" | "hazard" | "status" | "stomp";
  noStatus?: boolean;
  /** Set on the secondary hit of an electric chain so it does not chain again. */
  chained?: boolean;
}

const center = (g: Game, e: Entity) => (g.side ? e.y - e.h / 2 : e.y);

/**
 * Systems that rule a hit out before it lands, for any target (the player included). Open
 * worlds (X1): a player up on a roof and a foe in the street cannot reach each other in melee.
 */
export const HIT_VETOES: ((g: Game, target: Entity, o: HitOpts) => boolean)[] = [];

/** Damage a non-player entity. Returns true when damage was applied. */
export function damage(g: Game, t: Entity, amount: number, o: HitOpts): boolean {
  if (!t.alive || t.gone || t.spawnT > 0) return false;
  if (t.kind === "player") return hurtPlayer(g, amount, o);
  for (let i = 0; i < HIT_VETOES.length; i++) if (HIT_VETOES[i]!(g, t, o)) return false;
  if (t.invulnT > 0 || hasFlag(t, Flag.Invulnerable) || hasFlag(t, Flag.Hidden) || t.boss?.invuln) return false;
  const arcane = o.element === "arcane";
  if (!arcane && (hasFlag(t, Flag.Shielded) || frontBlocked(g, t, o))) {
    g.emit({ t: "blocked", target: t.id, x: t.x, y: center(g, t) });
    if (o.kb > 0) push(g, t, o.kb * 0.3, o.dirX, o.dirY);
    return false;
  }
  const dmg = Math.max(1, Math.round(amount * (arcane ? 1 : 1 - t.armor)));
  t.hp -= dmg;
  t.hurtT = 0;
  t.ai.hit = true;
  const src = g.get(o.source);
  const byPlayer = src ? src.team === Team.Player : false;
  if (byPlayer) g.d.state.stats.damageDealt += dmg;
  const k = o.kb * (1 - t.kbResist);
  if (k > 0.05 && t.kind !== "boss" && t.kind !== "object") {
    push(g, t, k, o.dirX, o.dirY);
    t.staggerT = FEEL.staggerTime * (1 - t.kbResist);
  }
  if (!o.noStatus) ELEMENT_IMPLS[o.element]?.apply(g, t, dmg, o);
  let killed = t.hp <= 0;
  if (t.kind === "boss") killed = bossDamaged(g, t);
  g.emit({ t: "hit", target: t.id, source: o.source, dmg, x: t.x, y: center(g, t), crit: !!o.crit, element: o.element, killed });
  if (byPlayer && !killed && o.kind !== "status") {
    g.hitstop(o.crit ? FEEL.hitstopCrit : FEEL.hitstopHit);
    g.shake(FEEL.shakeHit);
  }
  if (killed) kill(g, t, o.source);
  return true;
}

/** Shielded archetypes (and custom shields) block hits from the front. */
function frontBlocked(g: Game, t: Entity, o: HitOpts): boolean {
  if (!t.ai.frontShield || t.ai.shieldDown) return false;
  if (o.dirX === 0 && o.dirY === 0) return false;
  const fx = g.side ? t.facing : Math.cos(t.dir);
  const fy = g.side ? 0 : Math.sin(t.dir);
  // The hit pushes along (dirX, dirY); it came from the front when that opposes facing.
  return o.dirX * fx + o.dirY * fy < -0.3;
}

function push(g: Game, t: Entity, k: number, dx: number, dy: number): void {
  if (g.side) {
    t.vx = (dx || t.facing * -1) * k * 1.6;
    if (t.gravity && t.grounded) t.vy = -Math.min(4, k * 0.6);
  } else {
    const m = Math.hypot(dx, dy) || 1;
    t.vx = (dx / m) * k * 1.6;
    t.vy = (dy / m) * k * 1.6;
  }
}

/**
 * Open worlds (C1): a hook that may lower the damage a hit deals the player, down to 0
 * (worn armour soaks it; an arrest replaces a fall). Only consulted when spec.open is set.
 */
export type PlayerHurtHook = (g: Game, dmg: number, o: HitOpts) => number;
let playerHurtHook: PlayerHurtHook | null = null;
export function setPlayerHurtHook(h: PlayerHurtHook | null): void {
  playerHurtHook = h;
}

/** Damage the player. Respects dash, i-frames, god mode and shield_block. */
export function hurtPlayer(g: Game, amount: number, o: HitOpts): boolean {
  const e = g.player;
  const P = g.d.pl;
  if (!e.alive || g.d.state.mode !== "playing") return false;
  if (P.godMode) return false;
  for (let i = 0; i < HIT_VETOES.length; i++) if (HIT_VETOES[i]!(g, e, o)) return false;
  if (o.kind !== "status") {
    if (P.dashT > 0 || e.invulnT > 0 || P.pound === 2) return false;
    if (P.blockT >= 0 && o.kind !== "hazard" && playerFacesHit(g, o)) {
      g.emit({ t: "blocked", target: e.id, x: e.x, y: center(g, e) });
      if (g.side) e.vx = (o.dirX || -e.facing) * 3;
      return false;
    }
  }
  const armor = Math.min(0.75, pct(g.mods, "armor"));
  let dmg = Math.max(1, Math.round(amount * (1 - armor)));
  if (playerHurtHook && g.spec.open) dmg = playerHurtHook(g, dmg, o);
  e.hp -= dmg;
  e.hurtT = 0;
  g.d.state.player.hp = Math.max(0, e.hp);
  g.d.state.stats.damageTaken += dmg;
  g.emit({ t: "player_hurt", dmg, x: e.x, y: center(g, e), src: o.source });
  if (o.kind !== "status") {
    e.invulnT = g.side ? SIDE.hurtInvuln : TOP.hurtInvuln;
    if (o.kind !== "hazard") {
      P.hurtLock = FEEL.playerHurtLock;
      const dx = o.dirX || (o.dirY ? 0 : -e.facing);
      if (g.side) {
        e.vx = Math.sign(dx) * FEEL.playerKnockback;
        e.vy = -5;
        e.grounded = false;
      } else {
        const m = Math.hypot(dx, o.dirY) || 1;
        e.vx = (dx / m) * FEEL.playerKnockback;
        e.vy = (o.dirY / m) * FEEL.playerKnockback;
      }
    }
    P.swing = null;
    P.pound = 0;
    P.climbing = false;
    g.hitstop(FEEL.hitstopPlayerHurt);
    g.shake(FEEL.shakePlayerHurt);
    g.emit({ t: "flash", color: "#d23c3c" });
    if (!o.noStatus) ELEMENT_IMPLS[o.element]?.apply(g, e, dmg, o);
  }
  if (e.hp <= 0) playerDie(g, o);
  return true;
}

function playerFacesHit(g: Game, o: HitOpts): boolean {
  if (o.dirX === 0 && o.dirY === 0) return true;
  const e = g.player;
  const fx = g.side ? e.facing : Math.cos(e.dir);
  const fy = g.side ? 0 : Math.sin(e.dir);
  return o.dirX * fx + o.dirY * fy < -0.2;
}

/** Remove a killed entity with all its consequences. */
export function kill(g: Game, e: Entity, killer: number): void {
  if (!e.alive) return;
  e.alive = false;
  e.hp = 0;
  e.telegraphs.length = 0;
  setAnim(e, "dead");
  g.emit({ t: "death", id: e.id, kind: e.kind, ref: e.ref, x: e.x, y: center(g, e) });
  switch (e.kind) {
    case "enemy": {
      g.d.state.stats.kills++;
      if (e.uid) memory(g, g.area.id).gone.push(e.uid);
      archetypeFor(g, e.arch).onDeath?.(e, g);
      onEnemyKilled(g, e);
      g.hitstop(e.heavy ? FEEL.hitstopHeavyKill : FEEL.hitstopKill);
      g.shake(e.heavy ? FEEL.shakeHeavyKill : FEEL.shakeKill);
      g.remove(e);
      g.signal("enemy_defeated", e.ref, 0);
      break;
    }
    case "boss":
      bossDefeated(g, e);
      g.remove(e);
      break;
    case "object":
      objectBroken(g, e, killer);
      break;
    default:
      g.remove(e);
  }
}

/** Box overlap between two entities, shrinking each by `shrink` of its size. */
export function overlap(g: Game, a: Entity, b: Entity, shrink: number): boolean {
  const aw = a.w * (1 - shrink) * 0.5;
  const bw = b.w * (1 - shrink) * 0.5;
  if (Math.abs(a.x - b.x) > aw + bw) return false;
  const ah = a.h * (1 - shrink) * 0.5;
  const bh = b.h * (1 - shrink) * 0.5;
  const ay = g.side ? a.y - a.h / 2 : a.y;
  const by = g.side ? b.y - b.h / 2 : b.y;
  return Math.abs(ay - by) <= ah + bh;
}

/** Contact damage from hostile bodies, and the stomp ability. */
export function contactDamage(g: Game): void {
  const p = g.player;
  if (!p.alive) return;
  const P = g.d.pl;
  const near = g.spatial.query(p.x - 3, p.y - 4, p.x + 3, p.y + 3, g.q);
  for (let i = 0; i < near.length; i++) {
    const e = near[i]!;
    if (e.team !== Team.Hostile || e.dmg <= 0 || !e.alive || e.spawnT > 0 || e.kind === "projectile" || e.kind === "zone") continue;
    if (e.flags & Flag.Hidden) continue;
    if (!overlap(g, p, e, 0.2)) continue;
    // Fairness floor: a grounded boss's body harms only near the ground, so a floor jump clears its charge.
    if (e.kind === "boss" && p.y < e.y - harmBand(g, e)) continue;
    // ... and only near its middle, so a running jump crosses it (FAIR.sideBodyCross).
    if (e.kind === "boss" && Math.abs(p.x - e.x) > harmHalfWidth(g, e) + p.w * 0.4) continue;
    if (g.side && g.has("stomp") && e.kind === "enemy" && p.vy > 0) {
      const prevBottom = p.y - p.vy * g.dt;
      if (prevBottom <= e.y - e.h + 0.35) {
        const ws = g.wstats[0];
        damage(g, e, ws ? ws.dmg : 16, { source: p.id, element: "none", kb: 2, dirX: 0, dirY: 1, kind: "stomp" });
        p.vy = -g.env.jumpSpeed * FEEL.stompBounceMul;
        P.jumping = true;
        P.cut = false;
        P.airDash = 1;
        if (g.has("double_jump")) P.airJumps = 1;
        p.invulnT = Math.max(p.invulnT, 0.1);
        g.emit({ t: "move_fx", fx: "bounce", id: p.id, x: p.x, y: p.y });
        continue;
      }
    }
    const dx = p.x - e.x;
    const dy = g.side ? 0 : p.y - e.y;
    const m = Math.hypot(dx, dy) || 1;
    hurtPlayer(g, e.dmg, { source: e.id, element: e.atkElement, kb: 6, dirX: dx / m, dirY: dy / m, kind: "contact", noStatus: e.atkElement === "none" });
    if (!p.alive) return;
  }
}
