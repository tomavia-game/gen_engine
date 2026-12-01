/**
 * Shared AI helpers: sensing, side and top movement, telegraphs and attacks.
 *
 * Fairness is enforced here, not by convention: `startTell` never warns for
 * less than FAIR.minTell (nor, for enemies, less than their ENEMY_TELL_TIME),
 * and the attack helpers (`enemyShot`, `strike`) refuse to fire unless a tell
 * completed within its delivery window (`armedT`).
 */
import { FAIR, Tile, type Telegraph } from "@gen/spec";
import type { Entity, Tell } from "../entity";
import { setAnim, Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { blocks, MASK } from "../world/grid";
import { spawnShot, type ShotOpts } from "../combat/projectiles";
import { hurtPlayer } from "../combat/damage";
import { angDiff } from "../math";

/* ----------------------------------------------------------------- sensing */

/**
 * Refresh e.ai.pdx / pdy / pdist (to the player's centre) every tick and
 * e.ai.see (line of sight) every few ticks.
 */
export function sense(e: Entity, g: Game): void {
  const p = g.player;
  const ex = e.x;
  const ey = g.side ? e.y - e.h / 2 : e.y;
  const py = g.side ? p.y - p.h / 2 : p.y;
  e.ai.pdx = p.x - ex;
  e.ai.pdy = py - ey;
  e.ai.pdist = Math.hypot(e.ai.pdx, e.ai.pdy);
  if (!p.alive) {
    e.ai.see = false;
    return;
  }
  if ((g.d.state.tick + e.id) % 6 === 0 || e.ai.see === undefined) {
    e.ai.see = e.ai.pdist < 24 && g.grid.los(ex, ey, p.x, py, MASK.projectile);
  }
}

/** Player within range and visible. */
export const canSee = (e: Entity, range: number) => !!e.ai.see && e.ai.pdist <= range;

/** Angle from the entity's centre to the player's centre. */
export const aimAtPlayer = (e: Entity) => Math.atan2(e.ai.pdy ?? 0, e.ai.pdx ?? 1);

export const centerY = (g: Game, e: Entity) => (g.side ? e.y - e.h / 2 : e.y);

/* ---------------------------------------------------------------- movement */

export const WALK_OK = 0;
export const WALK_WALL = 1;
export const WALK_LEDGE = 2;

/**
 * Side view: walk in `dir` (-1, 0, 1) unless a wall or (for walkers on the
 * ground) a ledge or floor hazard is ahead. Returns WALK_* and sets vx.
 */
export function walkSide(e: Entity, g: Game, dir: number, speed: number): number {
  if (dir === 0) {
    e.vx = 0;
    return WALK_OK;
  }
  const grid = g.grid;
  const ahead = Math.floor(e.x + dir * (e.w / 2 + 0.08));
  const r0 = Math.floor(e.y - e.h + 0.05);
  const r1 = Math.floor(e.y - 0.05);
  for (let r = r0; r <= r1; r++) {
    if (blocks(grid.at(ahead, r), e.mask)) {
      e.vx = 0;
      return WALK_WALL;
    }
  }
  if (e.gravity && e.grounded) {
    let ledge: boolean;
    const plat = e.groundRef ? g.get(e.groundRef) : undefined;
    if (plat) {
      const edge = e.x + dir * (e.w / 2 + 0.08);
      ledge = edge < plat.x - plat.w / 2 || edge > plat.x + plat.w / 2;
    } else {
      const below = grid.at(ahead, Math.floor(e.y + 0.05));
      const holds = blocks(below, e.mask) || below === Tile.OneWay || below === Tile.Ladder;
      ledge = !holds || grid.at(ahead, r1) === Tile.Hazard;
    }
    if (ledge) {
      e.vx = 0;
      return WALK_LEDGE;
    }
  }
  e.vx = dir * speed;
  e.facing = dir;
  return WALK_OK;
}

/** Side view: hop over a one-tile step. */
export function hop(e: Entity, g: Game, height = 1.4): void {
  if (!e.grounded || !e.gravity) return;
  e.vy = -Math.sqrt(2 * g.env.gravity * height);
  e.grounded = false;
}

const PATH_REPLAN = 0.6;

/**
 * Top view (and side-view flyers): steer toward a point. Goes straight when
 * the way is clear, otherwise follows a budgeted grid A* path (replanned at
 * most every PATH_REPLAN seconds).
 */
export function steer(e: Entity, g: Game, tx: number, ty: number, speed: number): void {
  const ey = centerY(g, e);
  let gx = tx;
  let gy = ty;
  // The straight-line check is the costly part; refresh it every few ticks.
  if ((g.d.state.tick + e.id) % 4 === 0 || e.ai.clear === undefined) e.ai.clear = clearPath(g, e, e.x, ey, tx, ty);
  if (!e.ai.clear) {
    e.ai.pathT = (e.ai.pathT ?? 0) - g.dt;
    const goal = Math.floor(ty) * g.area.w + Math.floor(tx);
    if (!e.ai.path || e.ai.pathT <= 0 || e.ai.pathGoal !== goal) {
      e.ai.path = e.ai.path ?? [];
      g.grid.path(Math.floor(e.x), Math.floor(ey), Math.floor(tx), Math.floor(ty), e.mask, e.ai.path);
      e.ai.pathT = PATH_REPLAN + g.rand() * 0.3;
      e.ai.pathGoal = goal;
    }
    const path = e.ai.path as number[];
    while (path.length) {
      const n = path[0]!;
      const nx = (n % g.area.w) + 0.5;
      const ny = Math.floor(n / g.area.w) + 0.5;
      if ((nx - e.x) ** 2 + (ny - ey) ** 2 < 0.2 || (path.length > 1 && clearPath(g, e, e.x, ey, (path[1]! % g.area.w) + 0.5, Math.floor(path[1]! / g.area.w) + 0.5))) path.shift();
      else {
        gx = nx;
        gy = ny;
        break;
      }
    }
  } else if (e.ai.path) e.ai.path.length = 0;
  const dx = gx - e.x;
  const dy = gy - ey;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) {
    e.vx = 0;
    if (!g.side || !e.gravity) e.vy = 0;
    return;
  }
  e.vx = (dx / d) * speed;
  if (!g.side || !e.gravity) e.vy = (dy / d) * speed;
  if (Math.abs(dx) > 0.05) e.facing = dx > 0 ? 1 : -1;
  e.dir = Math.atan2(dy, dx);
}

/** Straight-line passability for this body (centre plus both shoulders). */
function clearPath(g: Game, e: Entity, x0: number, y0: number, x1: number, y1: number): boolean {
  const grid = g.grid;
  if (!grid.los(x0, y0, x1, y1, e.mask)) return false;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const ox = (-dy / d) * e.w * 0.45;
  const oy = (dx / d) * e.h * 0.45;
  return grid.los(x0 + ox, y0 + oy, x1 + ox, y1 + oy, e.mask) && grid.los(x0 - ox, y0 - oy, x1 - ox, y1 - oy, e.mask);
}

/** Top view idle wander: short walks in random directions with pauses. */
export function wander(e: Entity, g: Game, speed: number): void {
  e.ai.wT = (e.ai.wT ?? 0) - g.dt;
  if (e.ai.wT <= 0 || e.hits) {
    const moving = g.rand() < 0.6;
    e.ai.wA = Math.floor(g.rand() * 8) * (Math.PI / 4);
    e.ai.wM = moving ? 1 : 0;
    e.ai.wT = 1 + g.rand() * 1.5;
  }
  const s = speed * (e.ai.wM ?? 0);
  e.vx = Math.cos(e.ai.wA ?? 0) * s;
  e.vy = Math.sin(e.ai.wA ?? 0) * s;
  if (Math.abs(e.vx) > 0.05) e.facing = e.vx > 0 ? 1 : -1;
  setAnim(e, s > 0 ? "move" : "idle");
}

export function halt(e: Entity, g: Game): void {
  e.vx = 0;
  if (!g.side || !e.gravity) e.vy = 0;
}

/* ------------------------------------------------------------- telegraphs */

/**
 * Start a telegraph on the entity. Duration is raised to FAIR.minTell, and for
 * enemies to their aggression's ENEMY_TELL_TIME. Emits a "tell" event.
 */
export function startTell(
  e: Entity, g: Game, pattern: string, shape: Telegraph["shape"], x: number, y: number, r: number, w: number, dir: number, dur: number,
): Tell {
  let d = Math.max(FAIR.minTell, dur);
  if (e.kind === "enemy") d = Math.max(d, e.tellTime);
  const tg: Tell = { shape, x, y, r, w, dir, t: 0, dur: d, el: 0 };
  e.telegraphs.push(tg);
  g.emit({ t: "tell", id: e.id, pattern, x, y });
  setAnim(e, "tell");
  return tg;
}

export function advanceTells(e: Entity, dt: number): void {
  for (const tg of e.telegraphs) {
    tg.el += dt;
    tg.t = Math.min(1, tg.el / tg.dur);
  }
}

export const tellReady = (tg: Tell) => tg.el >= tg.dur;

/** Finish a telegraph and open a delivery window during which attacks may land. */
export function endTell(e: Entity, tg: Tell, window = 0.3): void {
  const i = e.telegraphs.indexOf(tg);
  if (i >= 0) e.telegraphs.splice(i, 1);
  e.armedT = Math.max(e.armedT, window);
}

export function clearTells(e: Entity): void {
  e.telegraphs.length = 0;
  e.armedT = 0;
}

/** Keep the delivery window open (sustained attacks such as a charge). */
export function holdArmed(e: Entity, seconds: number): void {
  if (e.armedT > 0) e.armedT = Math.max(e.armedT, seconds);
}

const warnedUntold = new Set<string>();

/** Gate for attacks: only inside a delivery window opened by a completed tell. */
export function armed(e: Entity, what: string): boolean {
  if (e.armedT > 0) return true;
  const key = `${e.kind}:${e.arch}:${what}`;
  if (!warnedUntold.has(key)) {
    warnedUntold.add(key);
    console.warn(`[sim] ${e.kind} "${e.ref}" (${e.arch}) tried to ${what} without a completed telegraph; blocked`);
  }
  return false;
}

/* ----------------------------------------------------------------- attacks */

/** Fire a hostile projectile (speed capped by FAIR via e.shotSpeed). Requires an armed window. */
export function enemyShot(e: Entity, g: Game, dir: number, o: Partial<ShotOpts> = {}): Entity | null {
  if (!armed(e, "shoot")) return null;
  const speed = Math.min(o.speed ?? e.shotSpeed, e.shotSpeed);
  return spawnShot(g, {
    owner: e.id, team: Team.Hostile, x: e.x + Math.cos(dir) * e.w * 0.4, y: centerY(g, e) + Math.sin(dir) * e.h * 0.3,
    range: 14, dmg: e.dmg, element: e.atkElement, kb: 5, variant: e.ref, r: 0.2, ...o, dir, speed,
  });
}

/**
 * Instant melee strike in a shape around a point. Requires an armed window.
 * Returns true if the player was hit.
 */
export function strike(e: Entity, g: Game, shape: "circle" | "cone" | "line", x: number, y: number, r: number, w: number, dir: number, dmg: number): boolean {
  if (!armed(e, "strike")) return false;
  const p = g.player;
  if (!p.alive) return false;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const pr = Math.max(p.w, p.h) * 0.4;
  const dx = p.x - x;
  const dy = py - y;
  const d = Math.hypot(dx, dy);
  let inside = false;
  if (shape === "circle") inside = d <= r + pr;
  else if (shape === "cone") inside = d <= r + pr && (d < pr || Math.abs(angDiff(Math.atan2(dy, dx), dir)) <= w + Math.atan2(pr, d));
  else {
    const c = Math.cos(dir);
    const s = Math.sin(dir);
    const along = dx * c + dy * s;
    inside = along >= -pr && along <= r + pr && Math.abs(-dx * s + dy * c) <= w / 2 + pr;
  }
  if (!inside) return false;
  const m = d || 1;
  return hurtPlayer(g, dmg, { source: e.id, element: e.atkElement, kb: 7, dirX: dx / m, dirY: dy / m, kind: "melee" });
}

/** Knockback friction while staggered or stunned. */
export function friction(e: Entity, g: Game): void {
  const k = 22 * g.dt;
  e.vx = Math.abs(e.vx) <= k ? 0 : e.vx - Math.sign(e.vx) * k;
  if (!g.side || !e.gravity) e.vy = Math.abs(e.vy) <= k ? 0 : e.vy - Math.sign(e.vy) * k;
}

export { FEEL };
