/**
 * lobber: keeps a middle distance and lobs bombs at where the player stands.
 * The landing spot is marked by a circle telegraph that follows the player
 * for half the tell, then locks; after the throw a marker stays on the spot
 * until the bomb lands. Side view: a real gravity arc that explodes on
 * landing. Top view: a lob that flies over obstacles to the marked point.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, centerY, endTell, enemyShot, halt, startTell, tellReady } from "../helpers";
import { approach, enemyDef, expireMarks, facePlayer, idleMove, mainTell, markTell, maxShotSpeed, floorBelow, recover, recovering, retreat } from "../kit";

/** Side-view bomb gravity (lighter than the player's so arcs stay readable). */
export const LOB_GRAVITY = 20;

const blastOf = (g: Game, e: Entity) => 1.0 + 0.1 * (enemyDef(g, e)?.power ?? 2);

/** Where a bomb aimed at the player should land. */
function target(e: Entity, g: Game): { x: number; y: number } {
  const p = g.player;
  if (!g.side) return { x: p.x, y: p.y };
  const f = floorBelow(g, p.x, p.y - 0.5);
  return { x: p.x, y: Number.isNaN(f) ? p.y : f };
}

/**
 * Side view: launch velocity for a gravity arc from (sx, sy) to (tx, ty)
 * within `cap`, preferring a pleasant flight time. Returns [vx, vy, time].
 */
export function ballistic(sx: number, sy: number, tx: number, ty: number, grav: number, cap: number): [number, number, number] {
  const dx = tx - sx;
  const dy = ty - sy;
  const want = Math.min(1.3, Math.max(0.6, 0.55 + Math.abs(dx) * 0.06));
  let fit: [number, number, number] | null = null;
  let slowest: [number, number, number] = [0, 0, want];
  let slowSp = Infinity;
  for (let T = 0.4; T <= 2.2; T += 0.05) {
    const vx = dx / T;
    const vy = (dy - 0.5 * grav * T * T) / T;
    const sp = Math.hypot(vx, vy);
    if (sp <= cap && (!fit || Math.abs(T - want) < Math.abs(fit[2] - want))) fit = [vx, vy, T];
    if (sp < slowSp) {
      slowSp = sp;
      slowest = [vx, vy, T];
    }
  }
  return fit ?? slowest;
}

/**
 * Side view: the x nearest `tx` (stepping toward the thrower) that `lobBomb` can land a bomb on with an arc
 * under the speed cap, the floor there given by `floorAt`. A target beyond reach would get a clamped launch
 * speed and land short of its mark; a mark placed here is where the bomb really lands.
 */
export function lobReachX(e: Entity, g: Game, tx: number, floorAt: (x: number) => number): number {
  const cap = Math.min(e.shotSpeed, maxShotSpeed(g));
  let x = tx;
  for (let i = 0; i < 80; i++) {
    const [vx, vy] = ballistic(e.x, e.y - e.h * 0.8, x, floorAt(x) - 0.25, LOB_GRAVITY, cap);
    if (Math.hypot(vx, vy) <= cap) return x;
    const step = Math.min(0.25, Math.abs(x - e.x));
    if (step <= 0) return x;
    x -= Math.sign(x - e.x) * step;
  }
  return x;
}

export function lobBomb(e: Entity, g: Game, tx: number, ty: number, blast: number, o: { dmg?: number; element?: string; linger?: string; variant?: string } = {}): number {
  if (g.side) {
    const sx = e.x;
    const sy = e.y - e.h * 0.8;
    const ty2 = ty - 0.25;
    const [vx, vy, T] = ballistic(sx, sy, tx, ty2, LOB_GRAVITY, Math.min(e.shotSpeed, maxShotSpeed(g)));
    const sp = Math.hypot(vx, vy);
    const shot = enemyShot(e, g, Math.atan2(vy, vx), { kind: "bomb", grav: LOB_GRAVITY, fuse: T + 0.04, blast, speed: sp, r: 0.25, ...o });
    if (shot) {
      // enemyShot launches from the body edge; start from the arc origin instead.
      shot.x = sx;
      shot.y = sy + 0.25;
    }
    return T;
  }
  const d = Math.hypot(tx - e.x, ty - e.y);
  const speed = Math.min(e.shotSpeed, Math.max(4, d / 0.8));
  enemyShot(e, g, Math.atan2(ty - e.y, tx - e.x), { kind: "lob", lobX: tx, lobY: ty, blast, speed, r: 0.25, ...o });
  return Math.max(0.35, d / speed);
}

export const lobber: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.shotSpeed = Math.min(maxShotSpeed(g), 11);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    expireMarks(e);
    if (recovering(e, g)) return;
    const blast = blastOf(g, e);
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      if (tg.t < 0.5) {
        const t = target(e, g);
        tg.x = t.x;
        tg.y = g.side ? t.y - 0.25 : t.y;
      }
      facePlayer(e);
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.2);
      const ty = g.side ? tg.y + 0.25 : tg.y;
      const T = lobBomb(e, g, tg.x, ty, blast);
      markTell(e, "circle", tg.x, tg.y, blast, 0, 0, T);
      e.ai.cd = e.ai.cooldown;
      setAnim(e, "attack");
      return recover(e, g, 0.5);
    }
    const aggro: number = e.ai.aggro;
    if (!canSee(e, aggro)) return idleMove(e, g);
    const d: number = e.ai.pdist;
    const pref = Math.min(aggro * 0.8, 7);
    if (d < pref * 0.6) retreat(e, g, e.ai.speed * 0.7);
    else if (d > aggro * 0.9) approach(e, g, g.player.x, g.player.y, e.ai.speed * 0.7, false);
    else {
      halt(e, g);
      facePlayer(e);
      setAnim(e, "idle");
    }
    if (e.ai.cd <= 0 && (!g.side || !e.gravity || e.grounded)) {
      const t = target(e, g);
      e.ai.st = "tell";
      halt(e, g);
      startTell(e, g, "lob", "circle", t.x, g.side ? t.y - 0.25 : t.y, blast, 0, 0, e.tellTime);
    }
  },
};
