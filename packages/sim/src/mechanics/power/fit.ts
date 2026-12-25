import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { overlapsSolid } from "../../world/collide";

const TRIES: readonly [number, number][] = [
  [0, 0], [0, -0.3], [0.3, 0], [-0.3, 0], [0.55, 0], [-0.55, 0], [0, -0.6], [0, 0.4], [0.5, -0.5], [-0.5, -0.5],
];

export function fitPlayer(g: Game, wide = false): boolean {
  const p = g.player;
  if (!overlapsSolid(g.grid, p)) return true;
  const { x, y } = p;
  for (const [dx, dy] of TRIES) if (place(g, p, x + dx, y + dy)) return true;
  if (wide)
    for (let r = 0.75; r <= 2.5; r += 0.25)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [0.7, -0.7], [-0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]] as const)
        if (place(g, p, x + dx * r, y + dy * r)) return true;
  p.x = x;
  p.y = y;
  return false;
}

function place(g: Game, p: Entity, x: number, y: number): boolean {
  p.x = x;
  p.y = y;
  return x > p.w / 2 && x < g.area.w - p.w / 2 && !overlapsSolid(g.grid, p);
}
