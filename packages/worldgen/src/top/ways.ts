import { GEN_OWN_STAIRS, Tile, type Area, type GameSpec } from "@gen/spec";
import { topReach, topTouch } from "../check/top";

export const ownStairs = (spec: GameSpec): boolean => (spec.meta.gen ?? 1) >= GEN_OWN_STAIRS;

export function stairsColumn(open: (x: number, y: number) => boolean, room: { x: number; y: number; w: number }, x0: number, taken: readonly number[]): number {
  const free = (x: number) =>
    x >= room.x && x + 1 < room.x + room.w &&
    taken.every((t) => Math.abs(t - x) >= 3) &&
    [x, x + 1].every((cx) => !open(cx, room.y - 1) && !open(cx, room.y - 2) && open(cx, room.y + 1));
  for (let d = 0; d < room.w; d++) for (const x of [x0 + d, x0 - d]) if (free(x)) return x;
  return x0;
}

export function crossedWays(area: Area): { from: string; to: string }[] {
  if (area.view !== "top" || area.exits.length < 2) return [];
  const cells = (e: Area["exits"][number]) => {
    const out: number[] = [];
    for (let y = Math.max(0, e.rect.y - 1); y <= Math.min(area.h - 1, e.rect.y + e.rect.h); y++)
      for (let x = Math.max(0, e.rect.x - 1); x <= Math.min(area.w - 1, e.rect.x + e.rect.w); x++) out.push(y * area.w + x);
    return out;
  };
  const all = { abilities: new Set(["swim", "dash"]), closed: new Set<string>() };
  const touches = (seen: Uint8Array, e: Area["exits"][number]) => topTouch(seen, area, e.rect.x + e.rect.w / 2, e.rect.y + 0.5);
  const out: { from: string; to: string }[] = [];
  for (const [name, p] of Object.entries(area.anchors)) {
    if (!name.startsWith("from:") && name !== "start") continue;
    const plain = topReach(area, all, p);
    for (const e of area.exits) {
      if (!touches(plain, e)) continue;
      const tiles = [...area.tiles];
      for (const o of area.exits) if (o !== e) for (const i of cells(o)) tiles[i] = Tile.Solid;
      if (!touches(topReach({ ...area, tiles }, all, p), e)) out.push({ from: name, to: e.toArea });
    }
  }
  return out;
}
