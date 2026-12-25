import { Tile, type Area, type GameSpec, type Vec2 } from "@gen/spec";
import { doorTrigger } from "../open/pois";
import { reachedFrom, type Way } from "./ways";

const NEAR = 46;
const CLEAR = 4;
const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const;

const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number, pad = 0) => x >= r.x - pad && x < r.x + r.w + pad && y >= r.y - pad && y < r.y + r.h + pad;

export function openWaysOf(spec: GameSpec, a: Area, from: Vec2, host: Vec2): Way[] {
  const reached = reachedFrom(spec, a, from);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= a.w || y >= a.h ? -1 : a.tiles[y * a.w + x]!);
  const named = a.open!.buildings.filter((b) => b.poi && !inside(b.rect, host.x, host.y, 3));
  const walls = a.open!.buildings.filter((b) => Math.hypot(b.rect.x + b.rect.w / 2 - host.x, b.rect.y + b.rect.h / 2 - host.y) < NEAR && !named.includes(b));
  const busy = (p: Vec2) =>
    a.exits.some((e) => Math.hypot(e.rect.x + e.rect.w / 2 - p.x, e.rect.y + e.rect.h / 2 - p.y) < CLEAR) ||
    a.spawns.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < 2) ||
    a.open!.pois.some((q) => Math.hypot((q.door ?? q).x - p.x, (q.door ?? q).y - p.y) < CLEAR);
  const out: Way[] = [];
  for (const b of walls)
    for (let y = b.rect.y; y < b.rect.y + b.rect.h; y++)
      for (let x = b.rect.x; x < b.rect.x + b.rect.w; x++) {
        if (at(x, y) !== Tile.Solid) continue;
        for (const [dx, dy] of SIDES) {
          const [px, py] = [dy ? 1 : 0, dx ? 1 : 0];
          if (inside(b.rect, x + dx, y + dy)) continue;
          if (![-1, 0, 1].every((k) => at(x + px * k, y + py * k) === Tile.Solid && at(x + dx + px * k, y + dy + py * k) === Tile.Empty && at(x + dx * 2 + px * k, y + dy * 2 + py * k) === Tile.Empty)) continue;
          const front = { x: x + dx * 2 + 0.5, y: y + dy * 2 + 0.5 };
          if (busy(front) || !reached(front)) continue;
          out.push({ at: front, rect: doorTrigger({ x, y }, { x: x + dx + 0.5, y: y + dy + 0.5 }), cells: [[x, y]], platform: [], door: { x: x + 0.5, y: y + 0.5, w: 1, h: 1 } });
        }
      }
  return out;
}
