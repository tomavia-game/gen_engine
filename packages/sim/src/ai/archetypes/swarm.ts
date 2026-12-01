/**
 * swarm: tiny, weak units (half health, 60% damage) that move as a flock:
 * separation keeps them from stacking on one point, cohesion and alignment
 * keep the group together, and the whole flock steers at the player once any
 * member has noticed them. A swarm placed in the world (it has a spawn uid)
 * brings SWARM_GROUP - 1 companions when it first acts; summoned swarm units
 * arrive alone so spawner and boss caps hold. Contact damage only.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { canSee, centerY, walkSide } from "../helpers";
import { enemyDef, playerCY, spotFree } from "../kit";
import { spawnEnemy } from "../../spawn";

export const SWARM_GROUP = 4;
const SEP = 0.8;
const q: Entity[] = [];

function spawnGroup(e: Entity, g: Game): void {
  const n = SWARM_GROUP - 1 + ((enemyDef(g, e)?.toughness ?? 1) >= 3 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let x = e.x + Math.cos(a) * 0.8;
    let y = e.y + Math.sin(a) * (g.side && e.gravity ? 0 : 0.8);
    if (!spotFree(g, x, y, e.w, e.h, e.mask)) {
      x = e.x;
      y = e.y;
    }
    const m = spawnEnemy(g, e.ref, x, y, true);
    if (!m) continue;
    m.ai.grouped = true;
    m.ai.flock = e.ai.flock;
    m.room = e.room;
  }
}

export const swarm: Archetype = {
  init(e, g) {
    e.hp = e.maxHp = Math.max(1, Math.round(e.hp * 0.5));
    e.dmg = Math.max(1, Math.round(e.dmg * 0.6));
    e.ai.flock = e.id;
    e.ai.grouped = false;
    e.ai.aware = false;
    e.ai.homeX = e.x;
    e.ai.homeY = centerY(g, e);
    e.ai.ph = g.rand() * Math.PI * 2;
  },
  update(e, g) {
    const dt = g.dt;
    if (!e.ai.grouped) {
      e.ai.grouped = true;
      if (e.uid) spawnGroup(e, g);
    }
    const ex = e.x;
    const ey = centerY(g, e);
    let sx = 0;
    let sy = 0;
    let cx = 0;
    let cy = 0;
    let ax = 0;
    let ay = 0;
    let n = 0;
    let aware = canSee(e, e.ai.aggro);
    const near = g.spatial.query(ex - 2.5, ey - 2.5, ex + 2.5, ey + 2.5, q);
    for (let i = 0; i < near.length && n < 8; i++) {
      const o = near[i]!;
      if (o === e || o.kind !== "enemy" || o.arch !== "swarm" || !o.alive) continue;
      const oy = centerY(g, o);
      const dx = ex - o.x;
      const dy = ey - oy;
      const d2 = dx * dx + dy * dy;
      if (d2 > 6.25) continue;
      n++;
      if (o.ai.aware) aware = true;
      cx += o.x;
      cy += oy;
      ax += o.vx;
      ay += o.vy;
      if (d2 < SEP * SEP) {
        const d = Math.sqrt(d2) || 0.01;
        const push = (SEP - d) / SEP;
        // Coincident units separate along an id-dependent direction.
        sx += d2 > 1e-6 ? (dx / d) * push : Math.cos(e.id) * push;
        sy += d2 > 1e-6 ? (dy / d) * push : Math.sin(e.id) * push;
      }
    }
    if (aware && e.ai.pdist > e.ai.aggro * 2) aware = false;
    e.ai.aware = aware;
    // Goal: the player when aware, else a lazy loop around home.
    const t = e.t + e.ai.ph;
    const gx = aware ? g.player.x : e.ai.homeX + Math.cos(t * 0.8) * 1.5;
    const gy = aware ? playerCY(g) : e.ai.homeY + Math.sin(t * 1.1) * 1.0;
    let dx = gx - ex;
    let dy = gy - ey;
    const gd = Math.hypot(dx, dy) || 1;
    // Ease off the goal when close, so the flock surrounds the target instead of piling onto it.
    const gw = Math.min(1, gd / 1.5);
    dx = (dx / gd) * gw;
    dy = (dy / gd) * gw;
    let vx = dx;
    let vy = dy;
    if (n) {
      const ccx = cx / n - ex;
      const ccy = cy / n - ey;
      vx += ccx * 0.25 + (ax / n) * 0.05 + sx * 4;
      vy += ccy * 0.25 + (ay / n) * 0.05 + sy * 4;
    }
    const vm = Math.hypot(vx, vy) || 1;
    const speed = e.ai.speed * (aware ? 1 : 0.5) * Math.min(1, vm);
    const tx = (vx / vm) * speed;
    const ty = (vy / vm) * speed;
    const k = Math.min(1, 8 * dt);
    if (g.side && e.gravity) {
      if (!e.grounded) return;
      const want = e.vx + (tx - e.vx) * k;
      if (walkSide(e, g, Math.sign(want), Math.abs(want)) !== 0) e.vx = 0;
    } else {
      e.vx += (tx - e.vx) * k;
      e.vy += (ty - e.vy) * k;
    }
    if (Math.abs(e.vx) > 0.1) e.facing = e.vx > 0 ? 1 : -1;
    setAnim(e, "move");
  },
};
