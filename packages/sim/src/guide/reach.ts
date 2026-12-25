import { Tile, type Vec2 } from "@gen/spec";
import { playerBreaks } from "../combat/weapons";
import type { Game } from "../game";
import { pickupPull } from "../objects";

interface Flood {
  key: string;
  seen: Uint8Array;
}

const floods = new WeakMap<Game, Map<string, Flood>>();

function openTiles(g: Game, area: string, doors: Int32Array, later: boolean): (c: number) => boolean {
  const tiles = g.world.areas[area]!.tiles;
  const edits = g.d.areas[area]?.tiles ?? {};
  const breaks = playerBreaks(g, "tiles");
  const swims = later || g.side || g.has("swim");
  const leaps = later || g.side || g.has("dash");
  return (c) => {
    if (doors[c]) return true;
    const t = edits[c] ?? tiles[c]!;
    if (t === Tile.Solid || t === Tile.Low) return false;
    if (t === Tile.Breakable) return breaks;
    if (t === Tile.Water) return swims;
    return t !== Tile.Pit || leaps;
  };
}

function flooded(g: Game, area: string, doors: Int32Array, from: Vec2, later: boolean): Uint8Array | null {
  const a = g.world.areas[area]!;
  const slot = `${area}|${later}`;
  const key = [Object.keys(g.d.areas[area]?.tiles ?? {}).length, playerBreaks(g, "tiles"), g.has("swim"), g.has("dash"), g.d.state.scars?.length ?? 0].join("|");
  const free = openTiles(g, area, doors, later);
  let start = -1;
  const x0 = Math.floor(from.x);
  const y0 = Math.floor(from.y);
  for (let r = 0; r <= 2 && start < 0; r++)
    for (let y = y0 - r; y <= y0 + r && start < 0; y++)
      for (let x = x0 - r; x <= x0 + r && start < 0; x++)
        if (x >= 0 && y >= 0 && x < a.w && y < a.h && Math.max(Math.abs(x - x0), Math.abs(y - y0)) === r && free(y * a.w + x)) start = y * a.w + x;
  if (start < 0) return null;
  let mine = floods.get(g);
  if (!mine) floods.set(g, (mine = new Map()));
  const hit = mine.get(slot);
  if (hit && hit.key === key && hit.seen[start]) return hit.seen;
  const seen = new Uint8Array(a.w * a.h);
  const queue = [start];
  seen[start] = 1;
  while (queue.length) {
    const c = queue.pop()!;
    const x = c % a.w;
    for (const n of [x > 0 ? c - 1 : -1, x < a.w - 1 ? c + 1 : -1, c - a.w, c + a.w]) {
      if (n < 0 || n >= seen.length || seen[n] || !free(n)) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  mine.set(slot, { key, seen });
  return seen;
}

export function canGet(g: Game, area: string, doors: Int32Array, from: Vec2, at: Vec2, how: "pickup" | "chest" | "breakable", later: boolean): boolean {
  if (how === "breakable" && !playerBreaks(g, "crates")) return false;
  const seen = flooded(g, area, doors, from, later);
  if (!seen) return true;
  const a = g.world.areas[area]!;
  const pull = how === "pickup" ? pickupPull(g) : 0;
  const R = Math.max(1, Math.ceil(pull + 0.5));
  const slack = 0.5 - Math.min(0.5, g.player.w / 2);
  const cx = Math.floor(at.x);
  const cy = Math.floor(at.y);
  for (let y = Math.max(0, cy - R); y <= Math.min(a.h - 1, cy + R); y++)
    for (let x = Math.max(0, cx - R); x <= Math.min(a.w - 1, cx + R); x++) {
      if (!seen[y * a.w + x]) continue;
      if (how !== "pickup") {
        if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) return true;
        continue;
      }
      const dx = Math.max(0, Math.abs(x + 0.5 - at.x) - slack);
      const dy = Math.max(0, Math.abs(y + 0.5 - at.y) - slack);
      if (Math.hypot(dx, dy) < pull) return true;
    }
  return false;
}
