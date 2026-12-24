import type { Game } from "../../game";
import type { Entity } from "../../entity";
import type { HitOpts } from "../../combat/damage";
import { ed, exploring } from "./data";

const levelOf = (g: Game, e: Entity | undefined): number => (!e ? 0 : e === g.player ? ed(g).level : (e.level ?? 0));

const CLOSE = new Set(["melee", "contact", "stomp"]);

export function levelVeto(g: Game, target: Entity, o: HitOpts): boolean {
  if (!o.kind || !CLOSE.has(o.kind) || !o.source || !exploring(g)) return false;
  const d = ed(g);
  if (d.level === 0 && !d.act) return false;
  const src = g.get(o.source);
  return levelOf(g, src) !== levelOf(g, target);
}

export function roofShot(g: Game, e: Entity): void {
  if (!exploring(g) || !e.proj) return;
  const d = ed(g);
  if (d.level === 0) return;
  const p = g.player;
  if (e.proj.owner === p.id) {
    e.collide = false;
    return;
  }
  const dx = p.x - e.x, dy = p.y - e.y;
  const dist = Math.hypot(dx, dy);
  const sp = Math.hypot(e.vx, e.vy);
  if (dist < 24 && sp > 0 && (dx * e.vx + dy * e.vy) / (dist * sp) > 0.9) e.collide = false;
}
