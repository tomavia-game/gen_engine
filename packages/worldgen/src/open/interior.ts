/**
 * Interiors: small indoor areas (at most OPEN.interior tiles) entered through a
 * door of the open world.
 *
 * - `buildPoiInterior`: the room behind a landmark with `interior: true`,
 *   furnished by its point-of-interest kind (a shop counter, armory racks, a
 *   safehouse bed, a garage bay). Pieces that say what the room is (a clinic's
 *   beds, a station's lockers, a bar's tables) use room-piece slots
 *   (`slot.prop(biome, "furniture", place)`, #27), so the art matches the sign
 *   over the door. The NPCs and objects of that landmark stand
 *   inside. Anchor `from:open` is the arrival just inside the door; the exit in
 *   the bottom wall leads back to `door:<poi>` in the open area.
 * - `buildTopInterior`: the `top_interior` layout for spec regions. Calm regions
 *   become one furnished room with their beats spread through it; regions with
 *   fights or many beats become a small building of rooms (the dungeon layout).
 */
import { GEN_ROOM_PEOPLE, OPEN, Tile, slot, type Area, type GameSpec } from "@gen/spec";
import { AreaBuilder } from "../canvas";
import { planHosts, objectProps } from "../hosts";
import { exitGateFor } from "../side/linear";
import { gateSpec, sameGate, type LayoutCtx } from "../layout";
import { Rng } from "../rng";
import { roomBeat } from "../top/beats";
import { TopKit } from "../top/kit";
import { buildTopDungeon } from "../top/dungeon";

/** An interactive object stands more than this many tiles (grid distance, either axis) from every person at its place. */
export const GIVER_GAP = 2;

const SIZES: Record<string, [number, number]> = {
  shop: [16, 12], armory: [18, 12], safehouse: [14, 10], home: [14, 10], garage: [20, 14], hangout: [18, 13],
  clinic: [16, 12], station: [18, 12], workshop: [16, 12], tower: [14, 14], lair: [16, 14],
};

export const roomPeopleSeen = (spec: GameSpec): boolean => (spec.meta.gen ?? 1) >= GEN_ROOM_PEOPLE;

export interface PoiInteriorOpts {
  spec: GameSpec;
  /** Area id of the interior. */
  id: string;
  poi: { id: string; kind: string; name: string };
  district: { id: string; biome: string; palette: string };
  seed: number;
}

export function buildPoiInterior(o: PoiInteriorOpts): Area {
  const [W0, H0] = SIZES[o.poi.kind] ?? [14, 10];
  const W = Math.min(OPEN.interior.w, W0), H = Math.min(OPEN.interior.h, H0);
  const rng = new Rng(o.seed);
  const biome = o.district.biome;
  const b = new AreaBuilder({ regionId: o.district.id, view: "top", layout: "top_interior", biome, palette: o.district.palette, lighting: "interior", weather: "none" }, W, H, Tile.Solid);
  const floor = b.material(slot.terrain(biome, "floor"));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { b.set(x, y, Tile.Empty, 0); b.setFloor(x, y, floor); }
  const mx = Math.floor(W / 2);
  // The door: a two-wide gap in the bottom wall.
  for (const x of [mx - 1, mx]) { b.set(x, H - 1, Tile.Empty, 0); b.setFloor(x, H - 1, floor); }
  b.exit("open", { x: mx - 1, y: H - 1, w: 2, h: 1 });
  b.exits[0]!.toAnchor = `door:${o.poi.id}`;
  b.anchor("from:open", mx, H - 2.5);
  b.anchor("to:open", mx, H - 1.5);
  // No door card in the gap: renderers cut the bottom wall away to show the room, so a
  // standing door there stood in the room's middle, in the player's way. The gap and its
  // exit are the door.

  const keep = new Set<number>();
  for (let y = H - 4; y < H; y++) for (let x = mx - 2; x <= mx + 1; x++) keep.add(y * W + x);
  const npcs = o.spec.npcs.filter((n) => n.at === o.poi.id);
  const objs = o.spec.objects.filter((x) => x.at === o.poi.id);
  const k = o.poi.kind;
  let staff = { x: mx + 0.5, y: 3.5 };
  const before = (foot: number) => { if (roomPeopleSeen(o.spec)) staff = { x: mx + 0.5, y: foot + 1.5 }; };
  if (k === "shop" || k === "armory" || k === "clinic" || k === "station" || k === "hangout" || k === "workshop") {
    // A counter across the room with a gap at each end. The people of the place stand on the
    // customer side, in front of it on the line from the door: behind it they were out of
    // talking range from where the player walks in.
    const cy = 4;
    // A shop's counter is a shop counter; the other counters are the biome's plain furniture.
    const counter = k === "shop" ? slot.prop(biome, "furniture", "shop") : slot.prop(biome, "furniture");
    for (let x = 3; x < W - 4; x++) {
      b.set(x, cy, Tile.Low);
      if ((x & 1) === 1) b.decoKey(counter, x + 0.5, cy + 0.6, "mid", { scale: 0.8 });
    }
    staff = { x: mx + 0.5, y: cy + 1.5 };
    // Racks, shelves, lockers or workbenches along the back wall.
    const back = k === "armory" ? slot.prop(biome, "wall") : k === "station" || k === "workshop" ? slot.prop(biome, "furniture", k) : k === "hangout" ? slot.prop(biome, "furniture") : slot.prop(biome, "container");
    for (let x = 2; x < W - 2; x += 3) b.decoKey(back, x + 0.5, 1.6, "back");
    for (let x = 2; x < W - 2; x += 4) b.decoKey(slot.prop(biome, "light"), x + 0.5, 1.2, "back", { light: { r: 4, color: "#ffd9a0" } });
    // What the room is for, in front of the counter along the side walls: a clinic's beds, a bar's tables.
    if (k === "clinic" || k === "hangout") {
      const piece = slot.prop(biome, "furniture", k);
      for (const y of [cy + 2.6, cy + 5.2]) {
        if (y > H - 4) continue;
        b.decoKey(piece, 2.5, y, "mid");
        b.decoKey(piece, W - 2.5, y, "mid", { flip: true });
      }
    }
  } else if (k === "safehouse" || k === "home") {
    b.decoKey(slot.prop(biome, "furniture", "home"), 3, 2.6, "mid", { scale: 1.2 });
    b.decoKey(slot.prop(biome, "furniture", "home"), W - 4, 2.6, "mid");
    b.decoKey(slot.prop(biome, "light"), W - 3, 1.4, "back", { light: { r: 5, color: "#ffcf8a" } });
    staff = { x: 3.5, y: 3.5 };
  } else if (k === "garage") {
    for (let x = 2; x < W - 2; x += 3) b.decoKey(slot.prop(biome, "container"), x + 0.5, 1.8, "back");
    b.decoKey(slot.prop(biome, "structure"), mx, H / 2, "mid", { scale: 1.4 });
    before(H / 2);
  } else {
    b.decoKey(slot.prop(biome, "furniture"), mx, H / 2 - 1, "mid", { scale: 1.2 });
    before(H / 2 - 1);
    b.decoKey(slot.prop(biome, "light"), 2.5, 1.4, "back", { light: { r: 4, color: "#ffd9a0" } });
  }
  const spots: { x: number; y: number }[] = [];
  // Interactive objects stay more than GIVER_GAP tiles from every person, so pressing E by a person
  // talks to them rather than reading the sign beside them.
  const people: { x: number; y: number }[] = [];
  const clear = (cx: number, cy: number) => people.every((s) => Math.max(Math.abs(Math.floor(s.x) - cx), Math.abs(Math.floor(s.y) - cy)) > GIVER_GAP);
  const freeSpot = (x: number, y: number, away = false): { x: number; y: number } => {
    for (let r = 0; r < W; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
          if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1) continue;
          if (b.get(cx, cy) !== Tile.Empty || keep.has(cy * W + cx) || spots.some((s) => Math.floor(s.x) === cx && Math.floor(s.y) === cy)) continue;
          if (away && !clear(cx, cy)) continue;
          const p = { x: cx + 0.5, y: cy + 0.5 };
          spots.push(p);
          return p;
        }
    return away ? freeSpot(x, y) : { x: mx + 0.5, y: 2.5 };
  };
  npcs.forEach((n, i) => {
    const p = freeSpot(staff.x + i * 2, staff.y);
    people.push(p);
    b.spawn("npc", n.id, p.x, p.y);
  });
  objs.forEach((x, i) => {
    const p = freeSpot(staff.x + (i + 1) * 3, staff.y, true);
    const props = objectProps(x);
    b.spawn("object", x.id, p.x, p.y, props ? { props } : {});
  });
  b.anchor(o.poi.id, mx, H / 2);
  void rng;
  const area = b.finish();
  area.id = o.id;
  area.parent = "open";
  return area;
}

const CALM = new Set(["intro", "npc", "shop", "landmark", "rest", "treasure", "choice", "teach", "secret", "exit", "puzzle"]);

export function buildTopInterior(ctx: LayoutCtx): Area {
  const { spec, plan, rng } = ctx;
  const region = plan.region;
  const beats = region.beats.filter((x) => x.beat !== "exit");
  if (beats.length > 6 || beats.some((x) => !CALM.has(x.beat)) || region.boss) return buildTopDungeon(ctx);
  const W = Math.min(OPEN.interior.w, 16 + 2 * beats.length), H = Math.min(OPEN.interior.h, 12 + beats.length);
  const b = new AreaBuilder(ctx.info, W, H, Tile.Solid);
  const kit = new TopKit(b, spec, plan, rng.fork("kit"));
  kit.carveRect({ x: 1, y: 1, w: W - 2, h: H - 2 });
  const hostPlan = planHosts(spec, kit.content, "top");
  const room = { x: 1, y: 2, w: W - 2, h: H - 5 };
  // Doors: back exits in the bottom wall, the way on in the top wall.
  const placed: ReturnType<typeof gateSpec>[] = [];
  const doorAt = (list: typeof plan.exits, y: number, inward: number) => list.forEach((e, k) => {
    const x = Math.floor(W / 2) - 1 + (k - (list.length - 1) / 2) * 4;
    for (const d of [0, 1]) { kit.carve(x + d, y); b.set(x + d, y, Tile.Empty, 0); kit.keep.add(y * W + x + d); kit.keep.add((y + inward) * W + x + d); }
    const g = gateSpec(e.gate);
    if (g && y === 0 && !placed.some((p) => sameGate(p, g))) { kit.door(x, y + 1, 2, 1, g); placed.push(g); }
    b.exit(e.to, { x, y, w: 2, h: 1 }, y === 0 ? exitGateFor(e.gate) : gateSpec(e.gate));
    b.anchor(`to:${e.to}`, x + 1, y + inward * 2.5 + 0.5);
  });
  // b.set on the wall row bypasses carve's margin.
  doorAt(plan.exits.filter((e) => e.back), H - 1, -1);
  doorAt(plan.exits.filter((e) => !e.back), 0, 1);
  const arrive = { x: W / 2, y: H - 2.5 };
  if (region.id === spec.start || !plan.from) b.anchor("start", arrive.x, arrive.y);
  for (const from of [plan.from, ...plan.incoming]) if (from && !b.anchors[`from:${from}`]) b.anchor(`from:${from}`, b.anchors[`to:${from}`]?.x ?? arrive.x, b.anchors[`to:${from}`]?.y ?? arrive.y);
  b.anchor("from:open", arrive.x, arrive.y);
  const list = region.beats.map((beat, index) => ({ beat, index, hosts: hostPlan.byBeat[index]! })).filter((x) => x.beat.beat !== "exit");
  for (const e of hostPlan.extras) list.push({ beat: { beat: e.kind === "npc" ? "npc" : "landmark", ref: e.ref ?? "" }, index: e.before - 0.5, hosts: e.hosts });
  list.sort((a, z) => a.index - z.index);
  list.forEach((m, k) => roomBeat(kit, room, m.beat, Math.floor(m.index), m.hosts, k, list.length, undefined, k === 0));
  for (let x = 2; x < W - 2; x += 4) b.deco("light", x + 0.5, 1.3, "back", { light: { r: 4, color: "#ffd9a0" } });
  b.deco("furniture", 2.5, H / 2, "mid");
  b.deco("furniture", W - 2.5, H / 2, "mid", { flip: true });
  b.waypoint(arrive.x, arrive.y);
  b.waypoint(W / 2, 2.5);
  return b.finish();
}
