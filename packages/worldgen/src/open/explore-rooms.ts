/**
 * X1 exploration: the inside of an ordinary building (docs/FLESHOUT.md). A small top-view
 * room sized from the building's footprint and furnished by one of four templates chosen
 * from the district style: a flat, a shop with its back room, a warehouse, a cabin. Like a
 * point-of-interest interior, the way in and out is a two-wide gap in the bottom wall that
 * leads back to `door:<building key>` in the open area (no door card, renderers cut the
 * bottom wall away); `from:open` is the arrival just inside.
 *
 * Containers (the searchable stashes) stand against walls on floor that the door reaches;
 * furniture never closes the way to one. The builder returns them and the free floor left
 * over, so the caller can hide a collectible or a note inside too.
 */
import { OPEN, Tile, slot, type Area, type Building } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import type { Rng } from "../rng";

export type RoomTemplate = "flat" | "shop" | "warehouse" | "cabin";

export interface RoomOpts {
  id: string;
  /** Building key in the open area: the exit leads back to anchor `door:<key>`. */
  key: string;
  template: RoomTemplate;
  building: Building;
  district: { id: string; biome: string; palette: string };
  /** How many containers to stand in the room. */
  containers: number;
  rng: Rng;
}

export interface Room {
  area: Area;
  /** Tile centres of the containers, in the order they were placed. */
  containers: { x: number; y: number }[];
  /** Other free floor reached from the door, away from it (for a hidden collectible or a note). */
  free: { x: number; y: number }[];
}

/** Template by district style: warehouses in working districts, cabins outside towns, shops on some downtown streets. */
export function roomTemplate(style: string, pick: number): RoomTemplate {
  if (style === "industrial" || style === "harbor") return "warehouse";
  if (style === "village" || !URBAN_ROOMS.has(style)) return "cabin";
  if (style === "downtown" || style === "oldtown") return pick < 0.45 ? "shop" : "flat";
  return "flat";
}
const URBAN_ROOMS = new Set(["downtown", "residential", "oldtown", "industrial", "harbor"]);

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function buildRoom(o: RoomOpts): Room {
  const r = o.building.rect;
  const t = o.template;
  const W = t === "warehouse" ? clamp(r.w + 8, 14, OPEN.interior.w) : t === "cabin" ? clamp(r.w + 4, 10, 14) : clamp(r.w + 6, 12, 22);
  const H = t === "warehouse" ? clamp(r.h + 6, 11, 18) : t === "cabin" ? clamp(r.h + 3, 8, 11) : clamp(r.h + 4, 9, 14);
  const biome = o.district.biome;
  const b = new AreaBuilder({ regionId: o.district.id, view: "top", layout: "top_interior", biome, palette: o.district.palette, lighting: "interior", weather: "none" }, W, H, Tile.Solid);
  const floor = b.material(slot.terrain(biome, "floor"));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { b.set(x, y, Tile.Empty, 0); b.setFloor(x, y, floor); }
  const mx = Math.floor(W / 2);
  for (const x of [mx - 1, mx]) { b.set(x, H - 1, Tile.Empty, 0); b.setFloor(x, H - 1, floor); }
  b.exit("open", { x: mx - 1, y: H - 1, w: 2, h: 1 });
  b.exits[0]!.toAnchor = `door:${o.key}`;
  b.anchor("from:open", mx, H - 2.5);
  b.anchor("to:open", mx, H - 1.5);

  // The walk in from the door stays clear of everything.
  const keep = new Uint8Array(W * H);
  for (let y = H - 4; y < H; y++) for (let x = mx - 2; x <= mx + 1; x++) if (x >= 0 && x < W) keep[y * W + x] = 1;
  const want: { x: number; y: number }[] = [];
  const prop = (cat: Parameters<typeof slot.prop>[1], x: number, y: number, layer: "back" | "mid" = "mid", scale = 1) => b.decoKey(slot.prop(biome, cat), x, y, layer, { scale });
  const lamp = (x: number, y: number) => b.decoKey(slot.prop(biome, "light"), x, y, "back", { light: { r: 4, color: "#ffd9a0" } });

  if (t === "warehouse") {
    // Rows of stacked crates (solid) with aisles between; containers at the aisle ends.
    for (let x = 3; x + 1 < W - 3; x += 4) {
      for (let y = 2; y < H - 5; y++) { if (!keep[y * W + x]) b.set(x, y, Tile.Solid); if (!keep[y * W + x + 1]) b.set(x + 1, y, Tile.Solid); }
      prop("container", x + 1, 2.4, "mid", 1.3);
      want.push({ x: x + 2, y: 1 }, { x: x - 1, y: H - 5 });
    }
    for (let x = 2; x < W - 2; x += 5) lamp(x + 0.5, 1.2);
  } else if (t === "shop") {
    // A counter across the front room with a gap at its end; shelves and a back room behind.
    const cy = Math.max(3, Math.floor(H / 2) - 1);
    for (let x = 2; x < W - 4; x++) if (!keep[cy * W + x]) b.set(x, cy, Tile.Low);
    for (let x = 2; x < W - 2; x += 3) prop("wall", x + 0.5, 1.4, "back");
    prop("furniture", 3.5, cy + 0.6, "mid", 0.9);
    want.push({ x: 2, y: cy - 1 }, { x: W - 2, y: 1 }, { x: 1, y: 1 }, { x: W - 2, y: cy + 1 }, { x: 1, y: H - 2 });
    lamp(W / 2, 1.2);
  } else if (t === "flat") {
    // A partition with a doorway splits the flat into a front room and a bedroom.
    const px = Math.floor(W / 2) + 2;
    const gap = 2 + Math.floor(o.rng.next() * Math.max(1, H - 7));
    for (let y = 1; y < H - 4; y++) if (y !== gap && y !== gap + 1) b.set(px, y, Tile.Solid);
    prop("furniture", 3, 2.6, "mid", 1.1);
    prop("furniture", px + 2.5, 2.4, "mid", 1.2);
    want.push({ x: 1, y: 1 }, { x: W - 2, y: 1 }, { x: W - 2, y: H - 2 }, { x: px - 1, y: 1 }, { x: 1, y: H - 2 });
    lamp(2.5, 1.2);
    lamp(W - 3, 1.2);
  } else {
    // A cabin: a hearth on the back wall, a table, a bunk.
    prop("furniture", mx, 2.4, "mid", 1.2);
    prop("furniture", 2.6, H / 2, "mid");
    want.push({ x: 1, y: 1 }, { x: W - 2, y: 1 }, { x: W - 2, y: H - 3 }, { x: 1, y: H - 3 });
    b.decoKey(slot.prop(biome, "light"), mx + 0.5, 1.3, "back", { light: { r: 5, color: "#ffb070" } });
  }

  // Floor the door reaches (Low counters and solid stacks are in the way).
  const seen = new Uint8Array(W * H);
  const q: number[] = [(H - 2) * W + mx];
  seen[q[0]!] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % W, y = (i - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
      const j = ny * W + nx;
      if (seen[j] || b.tiles[j] !== Tile.Empty) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  const used = new Set<number>();
  const ok = (x: number, y: number) => {
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return false;
    const i = y * W + x;
    return !!seen[i] && !keep[i] && !used.has(i);
  };
  const containers: { x: number; y: number }[] = [];
  const take = (x: number, y: number) => {
    used.add(y * W + x);
    // Neighbours stay free so containers never stand shoulder to shoulder.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) used.add((y + dy) * W + x + dx);
    containers.push({ x: x + 0.5, y: y + 0.5 });
    prop("container", x + 0.5, y + 0.55, "mid", 0.85);
  };
  for (const p of want) {
    if (containers.length >= o.containers) break;
    if (ok(p.x, p.y)) take(p.x, p.y);
  }
  // Not enough wall spots: any reached floor against a wall.
  for (let y = 1; y < H - 1 && containers.length < o.containers; y++)
    for (let x = 1; x < W - 1 && containers.length < o.containers; x++) {
      if (!ok(x, y)) continue;
      const wall = b.tiles[(y - 1) * W + x] !== Tile.Empty || b.tiles[y * W + x - 1] !== Tile.Empty || b.tiles[y * W + x + 1] !== Tile.Empty;
      if (wall) take(x, y);
    }
  const free: { x: number; y: number }[] = [];
  for (let y = 1; y < H - 3; y++) for (let x = 1; x < W - 1; x++) if (ok(x, y)) free.push({ x: x + 0.5, y: y + 0.5 });

  const area = b.finish();
  area.id = o.id;
  area.parent = "open";
  return { area, containers, free };
}
