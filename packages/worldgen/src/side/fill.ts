/**
 * Top up a side-view stage to the enemy floor (density.ts): each missing
 * enemy goes on ground beside the route, at the route point farthest (along
 * the stage) from every enemy already there, clear of the arrival, the exit
 * and calm places. Deterministic (the kit's own seeded streams).
 */
import { enemyFloor, routePoints, spreadEnemies } from "../density";
import type { SideKit } from "./kit";

export function fillSideEnemies(kit: SideKit, w: number): number {
  const b = kit.b;
  if (!kit.content.enemies.length) return 0;
  const { need } = enemyFloor(kit.spec, kit.plan.region.id, "side", w, b.h, b.tiles);
  const have = b.spawns.filter((s) => s.kind === "enemy");
  if (have.length >= need) return 0;
  const calm = (x: number) => kit.zones.some((z) => z.mood === "calm" && x >= z.x0 && x <= z.x1);
  const candidates = routePoints(b.route, 8).filter((p) => p.x > 14 && p.x < w - 10 && kit.isSafe(p.x, p.y) && !calm(p.x));
  const dist = (a: { x: number; y: number }, c: { x: number; y: number }) => Math.abs(a.x - c.x);
  return spreadEnemies(candidates, have, need - have.length, 8, (p) => {
    // Ground a few tiles round the route point, never far above or below the way the player goes.
    const placed = kit.enemies(1, Math.floor(p.x) - 4, Math.floor(p.x) + 5, { y0: Math.floor(p.y) - 3, y1: Math.floor(p.y) + 3 })[0];
    return placed ? { x: placed.x, y: placed.y } : null;
  }, dist);
}
