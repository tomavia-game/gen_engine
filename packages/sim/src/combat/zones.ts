/**
 * Area damage, explosions, lingering zones and breakable tiles.
 * Zones are entities of kind "zone" whose `variant` names the look
 * ("explosion", "pool_fire", "pool_poison", "aura", "shockwave").
 */
import { Tile } from "@gen/spec";
import type { Entity } from "../entity";
import { Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { damage, hurtPlayer } from "./damage";
import { memory } from "../area";
import { hitObject } from "../objects";

const q3: Entity[] = [];

/** Damage everything of the other team inside a circle. Returns the number hit. */
export function areaDamage(g: Game, x: number, y: number, r: number, dmg: number, team: number, element: string, kb: number, source: number, exclude?: number[]): number {
  let n = 0;
  if (team !== Team.Player) {
    const p = g.player;
    const py = g.side ? p.y - p.h / 2 : p.y;
    const pr = Math.max(p.w, p.h) * 0.35;
    if (p.alive && (p.x - x) ** 2 + (py - y) ** 2 <= (r + pr) ** 2) {
      const m = Math.hypot(p.x - x, py - y) || 1;
      if (hurtPlayer(g, dmg, { source, element, kb, dirX: (p.x - x) / m, dirY: (py - y) / m, kind: "area" })) n++;
    }
    return n;
  }
  const near = g.spatial.query(x - r - 2, y - r - 2, x + r + 2, y + r + 2, q3);
  for (let i = 0; i < near.length; i++) {
    const t = near[i]!;
    if (!t.alive || t.team === team || (exclude && exclude.includes(t.id))) continue;
    const isTarget = t.kind === "enemy" || t.kind === "boss" || (t.kind === "object" && t.obj?.hittable);
    if (!isTarget) continue;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    const tr = Math.max(t.w, t.h) * 0.5;
    const d2 = (t.x - x) ** 2 + (ty - y) ** 2;
    if (d2 > (r + tr) ** 2) continue;
    const m = Math.sqrt(d2) || 1;
    if (t.kind === "object") {
      if (hitObject(g, t, dmg, element, source)) n++;
    } else if (damage(g, t, dmg, { source, element, kb, dirX: (t.x - x) / m, dirY: (ty - y) / m, kind: "area" })) n++;
    if (exclude) exclude.push(t.id);
  }
  if (team === Team.Player) breakTilesIn(g, x, y, r);
  return n;
}

export function breakTile(g: Game, c: number, r: number): boolean {
  if (g.grid.at(c, r) !== Tile.Breakable) return false;
  g.grid.set(c, r, Tile.Empty);
  memory(g, g.area.id).tiles[r * g.area.w + c] = Tile.Empty;
  g.emit({ t: "object", id: 0, ref: "tile", type: "breakable", state: "break", x: c + 0.5, y: r + 0.5 });
  return true;
}

export function breakTilesIn(g: Game, x: number, y: number, r: number): void {
  for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++)
    for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
      if (g.grid.at(cx, cy) !== Tile.Breakable) continue;
      const nx = Math.max(cx, Math.min(x, cx + 1));
      const ny = Math.max(cy, Math.min(y, cy + 1));
      if ((nx - x) ** 2 + (ny - y) ** 2 <= r * r) breakTile(g, cx, cy);
    }
}

export interface ZoneOpts {
  team: number;
  dmg: number;
  element: string;
  life: number;
  /** Seconds between damage pulses; 0 for a single pulse on creation. */
  period: number;
  follow?: number;
  source?: number;
}

export function spawnZone(g: Game, variant: string, x: number, y: number, r: number, o: ZoneOpts): Entity {
  const e = g.newEntity("zone", variant, x, g.side ? y + r : y, r * 2, r * 2);
  e.variant = variant;
  e.team = o.team;
  e.collide = false;
  e.element = o.element;
  e.light = variant.startsWith("pool_fire") || variant === "explosion" ? r + 1 : 0;
  e.zone = { team: o.team, dmg: o.dmg, element: o.element, r, life: o.life, period: o.period, tickT: 0, follow: o.follow ?? 0, once: o.period <= 0, done: false };
  e.ai.source = o.source ?? 0;
  if (o.follow) e.ai.persist = true;
  return e;
}

/** Explosion: one damage pulse, a short-lived visual zone, optional lingering pool. */
export function explode(g: Game, x: number, y: number, r: number, dmg: number, team: number, element: string, source: number, linger = ""): void {
  g.emit({ t: "explosion", x, y, r, element });
  g.shake(FEEL.shakeExplosion);
  areaDamage(g, x, y, r, dmg, team, element, 6, source);
  spawnZone(g, "explosion", x, y, r, { team, dmg: 0, element, life: 0.35, period: 0, source });
  if (linger) spawnZone(g, linger, x, y, r * 0.9, { team, dmg: Math.max(1, Math.round(dmg * 0.25)), element, life: 3, period: 0.5, source });
}

export function updateZone(g: Game, e: Entity): void {
  const z = e.zone!;
  z.life -= g.dt;
  if (z.follow) {
    const f = g.get(z.follow);
    if (!f) {
      g.remove(e);
      return;
    }
    e.x = f.x;
    e.y = g.side ? f.y - f.h / 2 + z.r : f.y;
  }
  if (z.life <= 0 && !z.follow) {
    g.remove(e);
    return;
  }
  if (z.dmg <= 0 || z.period <= 0) return;
  z.tickT -= g.dt;
  if (z.tickT <= 0) {
    z.tickT += z.period;
    const cy = g.side ? e.y - z.r : e.y;
    areaDamage(g, e.x, cy, z.r, z.dmg, z.team, z.element, 1, e.ai.source || e.id);
  }
}
