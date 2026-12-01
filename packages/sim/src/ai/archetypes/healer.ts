/**
 * healer: never fights. It keeps at least KEEP_AWAY tiles from the player
 * (fleeing when closer) while drifting toward wounded allies. When one is
 * within its heal radius it shows a circle telegraph of that radius around
 * itself, then every wounded ally inside (not itself, not bosses) regains a
 * share of its health. Emits an "attack" event of kind "heal" at each ally.
 */
import { setAnim, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { Archetype } from "../registry";
import { centerY, endTell, halt, startTell, tellReady } from "../helpers";
import { approach, enemyDef, idleMove, mainTell, recover, recovering, retreat } from "../kit";

export const KEEP_AWAY = 5;
export const HEAL_R = 4;
const q: Entity[] = [];

function wounded(e: Entity, g: Game, r: number): Entity | null {
  let best: Entity | null = null;
  let bf = 1;
  const ey = centerY(g, e);
  const near = g.spatial.query(e.x - r, ey - r, e.x + r, ey + r, q);
  for (const o of near) {
    if (o === e || o.kind !== "enemy" || !o.alive || o.gone || o.hp >= o.maxHp) continue;
    if (Math.hypot(o.x - e.x, centerY(g, o) - ey) > r) continue;
    const f = o.hp / o.maxHp;
    if (f < bf) {
      bf = f;
      best = o;
    }
  }
  return best;
}

export const healer: Archetype = {
  init(e, g) {
    e.ai.dir = g.rand() < 0.5 ? -1 : 1;
    e.ai.healPct = 0.2 + 0.05 * (enemyDef(g, e)?.power ?? 2);
  },
  update(e, g) {
    const dt = g.dt;
    e.ai.cd -= dt;
    if (recovering(e, g)) return;
    if (e.ai.st === "tell") {
      halt(e, g);
      const tg = mainTell(e);
      if (!tg) return void (e.ai.st = "idle");
      tg.x = e.x;
      tg.y = centerY(g, e);
      if (!tellReady(tg)) return;
      endTell(e, tg, 0.1);
      const ey = centerY(g, e);
      const near = g.spatial.query(e.x - HEAL_R, ey - HEAL_R, e.x + HEAL_R, ey + HEAL_R, q);
      for (const o of near) {
        if (o === e || o.kind !== "enemy" || !o.alive || o.gone || o.hp >= o.maxHp) continue;
        const oy = centerY(g, o);
        if (Math.hypot(o.x - e.x, oy - ey) > HEAL_R + o.w * 0.5) continue;
        o.hp = Math.min(o.maxHp, o.hp + Math.max(1, Math.round(o.maxHp * e.ai.healPct)));
        g.emit({ t: "attack", id: e.id, weapon: e.ref, kind: "heal", x: o.x, y: oy, dir: Math.atan2(oy - ey, o.x - e.x), combo: 0 });
      }
      setAnim(e, "cast");
      e.ai.cd = e.ai.cooldown * 1.3;
      return recover(e, g, 0.5);
    }
    const aware = !!e.ai.see && e.ai.pdist < e.ai.aggro * 1.2;
    if (aware && e.ai.pdist < KEEP_AWAY) retreat(e, g, e.ai.speed);
    else {
      const w = wounded(e, g, 8);
      if (w && Math.hypot(w.x - e.x, centerY(g, w) - centerY(g, e)) > HEAL_R * 0.6) {
        // Go to the ally, but never step toward the player inside KEEP_AWAY.
        const tx = w.x;
        const ty = centerY(g, w);
        const toward = (tx - e.x) * e.ai.pdx + (ty - centerY(g, e)) * e.ai.pdy > 0;
        if (!aware || !toward || e.ai.pdist > KEEP_AWAY + 1.5) approach(e, g, tx, ty, e.ai.speed * 0.8, false);
        else {
          halt(e, g);
          setAnim(e, "idle");
        }
      } else if (aware) {
        halt(e, g);
        setAnim(e, "idle");
      } else idleMove(e, g, 0.3);
    }
    if (e.ai.cd <= 0 && wounded(e, g, HEAL_R)) {
      e.ai.st = "tell";
      halt(e, g);
      startTell(e, g, "heal", "circle", e.x, centerY(g, e), HEAL_R, 0, 0, e.tellTime);
    }
  },
};
