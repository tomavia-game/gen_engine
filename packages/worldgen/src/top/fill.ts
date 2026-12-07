/**
 * Top up an open-field top-view stage to the enemy floor (density.ts): each
 * missing enemy goes on reachable floor near the point of the route farthest
 * from every enemy already there, outside calm places (town squares, camps,
 * people) and safe zones. Deterministic (the kit's own seeded streams).
 */
import { enemyFloor, routePoints, spreadEnemies } from "../density";
import type { TopKit } from "./kit";

/** Floor cells reachable from (x, y) within `r` tiles (4-neighbour flood over walkable floor). */
function nearFloor(kit: TopKit, x: number, y: number, r: number): { x: number; y: number }[] {
  const sx = Math.floor(x), sy = Math.floor(y);
  if (!kit.isFloor(sx, sy)) return [];
  const w = kit.w;
  const seen = new Set<number>([sy * w + sx]);
  const out: { x: number; y: number }[] = [];
  const queue = [{ x: sx, y: sy }];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    out.push(c);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = c.x + dx, ny = c.y + dy;
      if (Math.abs(nx - sx) > r || Math.abs(ny - sy) > r || seen.has(ny * w + nx) || !kit.isFloor(nx, ny)) continue;
      seen.add(ny * w + nx);
      queue.push({ x: nx, y: ny });
    }
  }
  return out;
}

export function fillTopEnemies(kit: TopKit): number {
  const b = kit.b;
  if (!kit.content.enemies.length) return 0;
  const { need } = enemyFloor(kit.spec, kit.plan.region.id, "top", b.w, b.h, b.tiles);
  const have = b.spawns.filter((s) => s.kind === "enemy");
  if (have.length >= need) return 0;
  const calm = (x: number, y: number) => kit.zones.some((z) => z.mood === "calm" && x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h);
  const rng = kit.rng.fork("fill");
  const candidates = routePoints(b.route, 6).filter((p) => kit.isSafe(p.x, p.y) && !calm(p.x, p.y));
  const dist = (a: { x: number; y: number }, c: { x: number; y: number }) => Math.sqrt((a.x - c.x) * (a.x - c.x) + (a.y - c.y) * (a.y - c.y));
  return spreadEnemies(candidates, have, need - have.length, 6, (p) => {
    const cells = nearFloor(kit, p.x, p.y, 5).filter((c) =>
      !kit.keep.has(c.y * kit.w + c.x) && kit.isSafe(c.x + 0.5, c.y + 0.5) && !calm(c.x, c.y) &&
      !b.spawns.some((s) => Math.abs(s.x - c.x - 0.5) < 2.2 && Math.abs(s.y - c.y - 0.5) < 2.2));
    const e = cells.length ? kit.content.pickEnemy() : undefined;
    if (!e) return null;
    const c = rng.pick(cells);
    return b.spawn("enemy", e.id, c.x + 0.5, c.y + 0.5);
  }, dist);
}
