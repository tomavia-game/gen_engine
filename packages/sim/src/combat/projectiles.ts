/**
 * Projectiles: straight shots with spread, pierce, wall bounce and homing;
 * gravity arcs (side) and lobs (top); bombs with fuses; boomerangs; orbit orbs.
 * A projectile's (x, y) is the centre of its circle in top view and the bottom
 * of its box in side view, like every other entity.
 */
import { Flag } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { angDiff } from "../math";
import { HIT_D, HIT_L, HIT_R, HIT_U, moveBody } from "../world/collide";
import { MASK } from "../world/grid";
import { damage, hurtPlayer } from "./damage";
import { breakTile, explode } from "./zones";
import { hitObject } from "../objects";

export interface ShotOpts {
  owner: number;
  team: number;
  /** Centre of the projectile at launch. */
  x: number;
  y: number;
  dir: number;
  speed: number;
  /** Travel distance in tiles (lifetime = range / speed). */
  range: number;
  dmg: number;
  element: string;
  kb: number;
  variant: string;
  kind?: "bullet" | "bomb" | "boomerang" | "orbit" | "lob";
  pierce?: number;
  bounce?: number;
  homing?: boolean;
  /** Side view gravity in tiles/s^2. */
  grav?: number;
  r?: number;
  fuse?: number;
  blast?: number;
  linger?: string;
  crit?: boolean;
  /** Top-view lob target. */
  lobX?: number;
  lobY?: number;
  src?: string;
}

const q: Entity[] = [];

/** Systems that adjust a shot as it is fired (X1: shots to and from a roof fly over the wall below it). */
export const SHOT_HOOKS: ((g: Game, e: Entity) => void)[] = [];

export function spawnShot(g: Game, o: ShotOpts): Entity {
  const r = o.r ?? 0.18;
  const e = g.newEntity("projectile", o.variant, o.x, g.side ? o.y + r : o.y, r * 2, r * 2);
  e.variant = o.variant;
  e.team = o.team;
  e.mask = MASK.projectile;
  e.element = o.element;
  e.dir = o.dir;
  e.vx = Math.cos(o.dir) * o.speed;
  e.vy = Math.sin(o.dir) * o.speed;
  e.light = o.element === "fire" || o.element === "electric" || o.element === "arcane" ? 1.5 : 0;
  const kind = o.kind ?? "bullet";
  const life = kind === "bomb" ? o.fuse ?? 1 : o.range / Math.max(0.1, o.speed);
  e.proj = {
    owner: o.owner, team: o.team, kind, dmg: o.dmg, element: o.element, kb: o.kb, pierce: o.pierce ?? 0,
    bounce: o.bounce ?? 0, homing: o.homing ? 1 : 0, grav: o.grav ?? 0, life, r, hits: [], fuse: o.fuse ?? 0,
    blast: o.blast ?? 0, sx: o.x, sy: o.y, tx: o.lobX ?? o.x, ty: o.lobY ?? o.y, ft: 0, ftT: 0,
    phase: kind === "boomerang" ? life * 0.5 : 0, linger: o.linger ?? "", crit: !!o.crit, reflected: false, src: o.src ?? "",
  };
  if (!g.side && (kind === "lob" || kind === "bomb") && o.lobX !== undefined) {
    const d = Math.hypot((o.lobX ?? o.x) - o.x, (o.lobY ?? o.y) - o.y);
    e.proj.ft = Math.max(0.35, d / Math.max(1, o.speed));
    e.collide = false;
  }
  if (kind === "orbit") {
    e.collide = false;
    e.ai.persist = true;
  }
  for (let i = 0; i < SHOT_HOOKS.length; i++) SHOT_HOOKS[i]!(g, e);
  g.emit({ t: "shoot", id: e.id, variant: o.variant, x: o.x, y: o.y, dir: o.dir });
  return e;
}

const cy = (g: Game, e: Entity) => (g.side ? e.y - e.proj!.r : e.y);

function boxHit(g: Game, x: number, y: number, r: number, t: Entity): boolean {
  const ty = g.side ? t.y - t.h / 2 : t.y;
  const nx = Math.max(t.x - t.w / 2, Math.min(x, t.x + t.w / 2));
  const ny = Math.max(ty - t.h / 2, Math.min(y, ty + t.h / 2));
  return (nx - x) ** 2 + (ny - y) ** 2 <= r * r;
}

export function updateProjectile(g: Game, e: Entity): void {
  const p = e.proj!;
  const dt = g.dt;
  if (p.kind === "orbit") {
    hitTargets(g, e, p);
    return;
  }
  p.life -= dt;
  if (p.life <= 0 && p.kind !== "boomerang") {
    finish(g, e);
    return;
  }

  // Top-view lobs fly over everything to their target point.
  if (p.ft > 0) {
    p.ftT += dt;
    const f = Math.min(1, p.ftT / p.ft);
    e.x = p.sx + (p.tx - p.sx) * f;
    e.y = p.sy + (p.ty - p.sy) * f;
    e.z = (1.5 + Math.hypot(p.tx - p.sx, p.ty - p.sy) * 0.12) * 4 * f * (1 - f);
    if (f >= 1) {
      e.z = 0;
      if (p.kind === "lob") {
        explode(g, e.x, e.y, Math.max(0.6, p.blast), p.dmg, p.team, p.element, p.owner, p.linger);
        g.remove(e);
      } else p.ft = 0; // a bomb rests until its fuse ends
    }
    return;
  }
  if (p.kind === "bomb" && !g.side && p.ft === 0) {
    e.vx = e.vy = 0;
    return;
  }

  if (p.homing) steerHoming(g, e, p);
  if (p.kind === "boomerang") {
    p.phase -= dt;
    if (p.phase <= 0) {
      const o = g.get(p.owner);
      if (!o) {
        g.remove(e);
        return;
      }
      const oy = g.side ? o.y - o.h / 2 : o.y;
      const dx = o.x - e.x;
      const dy = oy - cy(g, e);
      const d = Math.hypot(dx, dy);
      if (d < 0.6 || p.life < -3) {
        g.remove(e);
        return;
      }
      if (!e.ai.back) {
        e.ai.back = true;
        p.hits.length = 0; // hits again on the way back
        e.collide = false;
      }
      const sp = Math.hypot(e.vx, e.vy) || 10;
      e.vx = (dx / d) * sp;
      e.vy = (dy / d) * sp;
    } else {
      // Decelerate on the way out so the turn reads.
      const k = 1 - dt * 1.2;
      e.vx *= k;
      e.vy *= k;
    }
  }
  if (p.grav) e.vy += p.grav * dt;

  if (e.collide) {
    const vx = e.vx;
    const vy = e.vy;
    const hits = moveBody(g.grid, null, e, vx * dt, vy * dt, 0);
    if (hits) {
      if (p.team === Team.Player) breakAhead(g, e, vx, vy);
      if (p.kind === "bomb") {
        e.vx = hits & (HIT_L | HIT_R) ? -vx * 0.5 : vx * 0.5;
        e.vy = hits & (HIT_U | HIT_D) ? -vy * 0.4 : vy;
        if (hits & HIT_D && Math.abs(e.vy) < 1.5) e.vy = 0;
      } else if (p.bounce > 0) {
        p.bounce--;
        e.vx = hits & (HIT_L | HIT_R) ? -vx : vx;
        e.vy = hits & (HIT_U | HIT_D) ? -vy : vy;
        g.emit({ t: "move_fx", fx: "bounce", id: e.id, x: e.x, y: e.y });
      } else if (p.kind === "boomerang") {
        p.phase = 0;
      } else {
        g.remove(e);
        return;
      }
    }
  } else {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }
  if (e.vx !== 0 || e.vy !== 0) e.dir = Math.atan2(e.vy, e.vx);
  if (p.kind !== "bomb") hitTargets(g, e, p);
  if (e.x < -4 || e.y < -8 || e.x > g.area.w + 4 || e.y > g.area.h + 8) g.remove(e);
}

function finish(g: Game, e: Entity): void {
  const p = e.proj!;
  if (p.kind === "bomb" || p.kind === "lob") {
    explode(g, e.x, cy(g, e), Math.max(0.6, p.blast), p.dmg, p.team, p.element, p.owner, p.linger);
  }
  g.remove(e);
}

function breakAhead(g: Game, e: Entity, vx: number, vy: number): void {
  const r = e.proj!.r + 0.08;
  const y = cy(g, e);
  if (vx) breakTile(g, Math.floor(e.x + Math.sign(vx) * r), Math.floor(y));
  if (vy) breakTile(g, Math.floor(e.x), Math.floor(y + Math.sign(vy) * r));
  if (vx) hitObjectIn(g, e, Math.floor(e.x + Math.sign(vx) * r), Math.floor(y));
  if (vy) hitObjectIn(g, e, Math.floor(e.x), Math.floor(y + Math.sign(vy) * r));
}

/**
 * A hittable object (a crate, a relay box) fills its cell with Solid, so a shot stops at the cell's edge
 * before its box touches the object: the shot hits the object there, as a swing would.
 */
function hitObjectIn(g: Game, e: Entity, cx: number, cyy: number): void {
  const p = e.proj!;
  const near = g.spatial.query(cx - 1, cyy - 1, cx + 2, cyy + 2, q);
  for (let i = 0; i < near.length; i++) {
    const t = near[i]!;
    if (t.kind !== "object" || !t.obj?.hittable || !t.alive || p.hits.includes(t.id)) continue;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    if (Math.abs(t.x - (cx + 0.5)) > t.w / 2 || Math.abs(ty - (cyy + 0.5)) > t.h / 2) continue;
    p.hits.push(t.id);
    hitObject(g, t, p.dmg, p.element, p.owner);
    return;
  }
}

function steerHoming(g: Game, e: Entity, p: NonNullable<Entity["proj"]>): void {
  if ((g.d.state.tick + e.id) % 8 === 0 || !e.ai.tg) {
    let best = 0;
    let bd = 64;
    const near = g.spatial.query(e.x - 8, e.y - 8, e.x + 8, e.y + 8, q);
    for (const t of near) {
      if (!isTarget(t, p.team)) continue;
      const d = (t.x - e.x) ** 2 + (t.y - e.y) ** 2;
      if (d < bd) {
        bd = d;
        best = t.id;
      }
    }
    e.ai.tg = best;
  }
  const t = e.ai.tg ? g.get(e.ai.tg) : undefined;
  if (!t) return;
  const ty = g.side ? t.y - t.h / 2 : t.y;
  const want = Math.atan2(ty - cy(g, e), t.x - e.x);
  const cur = Math.atan2(e.vy, e.vx);
  const turn = Math.max(-5 * g.dt, Math.min(5 * g.dt, angDiff(want, cur)));
  const sp = Math.hypot(e.vx, e.vy);
  e.vx = Math.cos(cur + turn) * sp;
  e.vy = Math.sin(cur + turn) * sp;
}

function isTarget(t: Entity, team: number): boolean {
  if (!t.alive || t.team === team || t.spawnT > 0) return false;
  if (team === Team.Player) return t.kind === "enemy" || t.kind === "boss" || (t.kind === "object" && !!t.obj?.hittable);
  return t.kind === "player";
}

/**
 * Open worlds: a hostile shot reaching a player who is driving hits the vehicle instead
 * (S2 registers it). Return true when the shot was dealt with (hit the vehicle or
 * missed it); the player's own box is then not tested.
 */
export type DriverShield = (g: Game, shot: Entity, p: NonNullable<Entity["proj"]>) => boolean;
let driverShield: DriverShield | null = null;
export function registerDriverShield(f: DriverShield | null): void {
  driverShield = f;
}

function hitTargets(g: Game, e: Entity, p: NonNullable<Entity["proj"]>): void {
  const x = e.x;
  const y = cy(g, e);
  if (p.team !== Team.Player) {
    const pl = g.player;
    if (driverShield && pl.flags & Flag.Driving && driverShield(g, e, p)) return;
    if (!pl.alive || !boxHit(g, x, y, p.r, pl)) return;
    const P = g.d.pl;
    if (P.blockT >= 0) {
      const fx = g.side ? pl.facing : Math.cos(pl.dir);
      const fy = g.side ? 0 : Math.sin(pl.dir);
      if (e.vx * fx + e.vy * fy < 0) {
        g.emit({ t: "blocked", target: pl.id, x: pl.x, y });
        if (P.blockT <= FEEL.perfectBlock) {
          // Perfect block: reflect toward where it came from, now hurting enemies.
          p.team = e.team = Team.Player;
          p.owner = pl.id;
          p.hits.length = 0;
          p.reflected = true;
          p.life = Math.max(p.life, 1.5);
          e.vx = -e.vx * 1.2;
          e.vy = -e.vy * 1.2;
          e.flags &= ~Flag.Hostile;
        } else g.remove(e);
        return;
      }
    }
    if (p.kind === "bomb") return;
    const m = Math.hypot(e.vx, e.vy) || 1;
    if (hurtPlayer(g, p.dmg, { source: p.owner, element: p.element, kb: p.kb, dirX: e.vx / m, dirY: e.vy / m, kind: "shot" }) || g.d.pl.dashT <= 0) {
      if (p.kind !== "orbit") g.remove(e);
    }
    return;
  }
  const near = g.spatial.query(x - 2, y - 2, x + 2, y + 2, q);
  for (let i = 0; i < near.length; i++) {
    const t = near[i]!;
    if (!isTarget(t, p.team) || p.hits.includes(t.id)) continue;
    if (!boxHit(g, x, y, p.r, t)) continue;
    if (p.kind === "orbit") {
      // Orbs hit each target at most once per cooldown window.
      const key = `h${t.id}`;
      if ((e.ai[key] ?? -1) > e.t) continue;
      e.ai[key] = e.t + FEEL.orbitHitCooldown;
    } else p.hits.push(t.id);
    const m = Math.hypot(e.vx, e.vy) || 1;
    if (t.kind === "object") hitObject(g, t, p.dmg, p.element, p.owner);
    else damage(g, t, p.dmg, { source: p.owner, element: p.element, kb: p.kb, dirX: e.vx / m, dirY: e.vy / m, crit: p.crit, kind: "shot" });
    if (p.kind === "orbit" || p.kind === "boomerang") continue;
    if (p.pierce-- <= 0) {
      g.remove(e);
      return;
    }
  }
}
