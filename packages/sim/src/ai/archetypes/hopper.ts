/**
 * hopper: moves only in jumps toward the player.
 *
 * Side view: a crouch, then a gravity arc (the kernel's gravity), with the
 * landing spot checked so it never hops off a ledge unless the player is
 * below. Hurts on contact.
 *
 * Top view: when it has noticed the player, each hop is an attack. The
 * landing spot is marked by a circle telegraph for the whole flight (the
 * flight lasts exactly the tell), and the landing releases a small shockwave
 * there. Unaware hops are short, harmless and untelegraphed.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, endTell, halt, startTell, strike, tellReady } from "../helpers";
import { attackEvent, mainTell, recover, recovering, spotFree } from "../kit";
import { blocks } from "../../world/grid";
import { Tile } from "@gen/spec";

const hopGap = (e: Entity) => Math.min(1.0, Math.max(0.35, e.ai.cooldown * 0.35));

/** Side: would a hop of `dist` in `dir` land on solid ground (or is the player below)? */
function sideLandingOk(e: Entity, g: Game, dir: number, dist: number): boolean {
  for (let d = 0.5; d <= dist + 0.01; d += 0.5) {
    const c = Math.floor(e.x + dir * (d + e.w / 2));
    const r = Math.floor(e.y + 0.05);
    const below = g.grid.at(c, r);
    if (!(blocks(below, e.mask) || below === Tile.OneWay) || g.grid.at(c, r - 1) === Tile.Hazard) return false;
  }
  return true;
}

function topTarget(e: Entity, g: Game, ax: number, ay: number, maxD: number): { x: number; y: number } | null {
  const dx = ax - e.x;
  const dy = ay - e.y;
  const d = Math.hypot(dx, dy) || 1;
  let len = Math.min(maxD, d);
  for (let i = 0; i < 4; i++) {
    const x = e.x + (dx / d) * len;
    const y = e.y + (dy / d) * len;
    if (spotFree(g, x, y, e.w, e.h, e.mask) && g.grid.los(e.x, e.y, x, y, e.mask)) return { x, y };
    len *= 0.6;
  }
  return null;
}

function launchTop(e: Entity, g: Game, tx: number, ty: number, time: number): void {
  e.ai.sx = e.x;
  e.ai.sy = e.y;
  e.ai.tx = tx;
  e.ai.ty = ty;
  e.ai.ft = time;
  e.ai.fT = 0;
  e.ai.st = "air";
  e.dmg = 0; // in the air: harmless until it lands
  setAnim(e, "jump");
}

export const hopper: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.ai.hopT = hopGap(e) * g.rand();
    e.ai.contact = e.dmg;
    e.ai.st = "idle";
  },
  interrupt(e) {
    e.z = 0;
    e.dmg = e.ai.contact;
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    const aware = canSee(e, e.ai.aggro);
    if (g.side) {
      if (!e.gravity) {
        // A flying hopper bounds through the air in arcs toward the player.
        e.ai.hopT -= dt;
        if (e.ai.hopT <= 0) {
          const dir = aware ? Math.sign(e.ai.pdx) || 1 : e.ai.dir;
          e.vx = dir * e.ai.speed * 1.2;
          e.vy = aware ? Math.max(-4, Math.min(4, e.ai.pdy * 2)) - 3 : -3;
          e.ai.hopT = hopGap(e) + 0.4;
          e.facing = dir;
        }
        e.vy += 9 * dt;
        e.vx *= 1 - dt;
        if (e.hits) e.ai.dir = -e.ai.dir;
        setAnim(e, "move");
        return;
      }
      if (!e.grounded) {
        setAnim(e, e.vy < 0 ? "jump" : "fall");
        if (e.ai.air === 0) e.ai.air = 1;
        return;
      }
      if (e.ai.air) {
        e.ai.air = 0;
        e.ai.hopT = hopGap(e);
        g.emit({ t: "move_fx", fx: "land", id: e.id, x: e.x, y: e.y });
      }
      e.vx = 0;
      e.ai.hopT -= dt;
      setAnim(e, e.ai.hopT < 0.15 ? "tell" : "idle");
      if (e.ai.hopT > 0) return;
      let dir = aware ? Math.sign(e.ai.pdx) || e.ai.dir : e.ai.dir;
      const dist = Math.min(aware ? Math.abs(e.ai.pdx) : 99, 1.4 + e.ai.speed * 0.35);
      const below = aware && e.ai.pdy > 1;
      if (!below && !sideLandingOk(e, g, dir, Math.max(0.5, dist))) {
        dir = -dir;
        e.ai.dir = dir;
        if (!sideLandingOk(e, g, dir, 0.5)) return void (e.ai.hopT = hopGap(e));
      }
      const height = 1.2 + 0.15 * e.ai.speed;
      const vy = Math.sqrt(2 * g.env.gravity * height);
      // Flight time of the arc (rise at gravity, fall at the heavier fall gravity).
      const air = vy / g.env.gravity + Math.sqrt((2 * height) / (g.env.gravity * 1.6));
      e.vy = -vy;
      e.vx = (dir * Math.max(0.5, dist)) / air;
      e.facing = dir;
      e.ai.air = 1;
      e.grounded = false;
      g.emit({ t: "move_fx", fx: "jump", id: e.id, x: e.x, y: e.y });
      setAnim(e, "jump");
      return;
    }

    // Top view
    if (e.ai.st === "air") {
      e.ai.fT += dt;
      const f = Math.min(1, e.ai.fT / e.ai.ft);
      const nx = e.ai.sx + (e.ai.tx - e.ai.sx) * f;
      const ny = e.ai.sy + (e.ai.ty - e.ai.sy) * f;
      e.vx = (nx - e.x) / Math.max(dt, 1e-6);
      e.vy = (ny - e.y) / Math.max(dt, 1e-6);
      e.z = 4 * (0.6 + 0.15 * Math.hypot(e.ai.tx - e.ai.sx, e.ai.ty - e.ai.sy)) * f * (1 - f);
      const tg = mainTell(e);
      if (f < 1) return;
      e.vx = e.vy = 0;
      e.z = 0;
      e.dmg = e.ai.contact;
      g.emit({ t: "move_fx", fx: "land", id: e.id, x: e.x, y: e.y });
      if (tg && tellReady(tg)) {
        endTell(e, tg, 0.15);
        strike(e, g, "circle", e.x, e.y, tg.r, 0, 0, e.dmg);
        attackEvent(e, g, "shockwave", 0);
        e.telegraphs.length = 0;
        return recover(e, g, 0.45);
      }
      e.telegraphs.length = 0;
      e.ai.st = "idle";
      e.ai.hopT = hopGap(e);
      return;
    }
    halt(e, g);
    e.ai.hopT -= dt;
    setAnim(e, e.ai.hopT < 0.15 ? "tell" : "idle");
    if (e.ai.hopT > 0) return;
    const reach = 1.8 + e.ai.speed * 0.35;
    if (aware && e.ai.cd <= 0) {
      const t = topTarget(e, g, g.player.x, g.player.y, reach);
      if (t) {
        const r = 0.9 + 0.1 * (enemyPower(g, e) - 1);
        const tg = startTell(e, g, "hop", "circle", t.x, t.y, r, 0, 0, e.tellTime);
        launchTop(e, g, t.x, t.y, tg.dur);
        e.ai.cd = e.ai.cooldown * 0.6;
        return;
      }
    }
    // Harmless repositioning hop.
    const a = aware ? Math.atan2(e.ai.pdy, e.ai.pdx) + (g.rand() - 0.5) * 1.2 : g.rand() * Math.PI * 2;
    const t = topTarget(e, g, e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3, reach * 0.6);
    if (t) launchTop(e, g, t.x, t.y, 0.45);
    e.ai.hopT = hopGap(e);
  },
};

function enemyPower(g: Game, e: Entity): number {
  return g.spec.enemies.find((x) => x.id === e.ref)?.power ?? 2;
}
