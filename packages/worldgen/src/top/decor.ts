/**
 * Top-view decoration. Tall pieces line wall edges and frame paths, ground
 * cover gathers in clusters away from the route, interiors get wall pieces on
 * north walls and furniture in calm rooms, dark regions get glowing pieces,
 * water gets edge detail, and landmarks become set pieces.
 */
import { Tile, slot } from "@gen/spec";
import { INDOOR, ORGANIC, isDark } from "../content";
import { lightColor } from "../side/finish";
import type { TopKit } from "./kit";

export function landmarkTop(kit: TopKit, id: string, x: number, y: number): void {
  const b = kit.b;
  b.decoKey(slot.landmark(id), x, y - 1, "mid", { scale: 1.8 });
  const organic = ORGANIC.has(b.biome);
  b.deco("tall", x - 3.2, y - 1.5, "mid", { scale: 1.2, sway: organic });
  b.deco("tall", x + 3.4, y - 1.2, "mid", { scale: 1.1, flip: true, sway: organic });
  b.deco("light", x - 1.8, y + 1.4, "mid", { light: { r: 4, color: lightColor(b.biome) }, scale: 0.8 });
  b.deco("small", x + 1.6, y + 1.6, "mid", { scale: 0.8, sway: organic });
  b.deco("sign", x + 2.4, y + 1.2, "mid", { scale: 0.8 });
}

/**
 * Safety net after all geometry: anything that ended up on a wall, pit or
 * hedge (a later beat reshaped the floor) moves to the nearest free floor.
 * Doors and anchors stay put: doors define the walls they sit in.
 */
export function settleTop(kit: TopKit): void {
  const b = kit.b;
  for (const s of b.spawns) {
    if (s.props?.gate || s.objectType === "door") continue;
    const t = b.get(Math.floor(s.x), Math.floor(s.y));
    if (t === Tile.Empty || t === Tile.Hazard || t === Tile.Breakable || (t === Tile.Water && s.kind === "enemy")) continue;
    const p = kit.freeNear(s.x, s.y);
    s.x = p.x + 0.5;
    s.y = p.y + 0.5;
  }
}

export function decorateTop(kit: TopKit): void {
  settleTop(kit);
  const b = kit.b;
  const rng = kit.rng.fork("decor");
  const organic = ORGANIC.has(b.biome);
  const indoor = INDOOR.has(b.biome);
  const dark = isDark(b.info.lighting);
  const color = lightColor(b.biome);
  const W = b.w, H = b.h;
  const occupied = new Set<number>();
  for (const s of b.spawns) occupied.add(Math.floor(s.y) * W + Math.floor(s.x));
  const onRoute = new Set<number>();
  for (const p of b.route) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) onRoute.add((Math.floor(p.y) + dy) * W + Math.floor(p.x) + dx);
  // Roads and their edges stay clear of clutter.
  for (let k = 0; k < W * H; k++) if (b.floor?.[k] === kit.pathMat) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) onRoute.add(k + dy * W + dx);
  const used = new Set<number>();
  const put = (cat: Parameters<typeof b.deco>[0], x: number, y: number, o: Parameters<typeof b.deco>[4] = {}, layer: "back" | "mid" | "front" = "mid") => {
    const k = Math.floor(y) * W + Math.floor(x);
    if (used.has(k)) return;
    used.add(k);
    b.deco(cat, x, y, layer, { flip: rng.chance(0.5), ...o });
  };
  const wall = (x: number, y: number) => b.get(x, y) === Tile.Solid;
  const floor = (x: number, y: number) => { const t = b.get(x, y); return t === Tile.Empty; };

  // Edge pieces: trees or pillars on the wall cells that border floor.
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      if (!wall(x, y)) continue;
      const borders = floor(x + 1, y) || floor(x - 1, y) || floor(x, y + 1) || floor(x, y - 1);
      if (!borders) {
        // Deep forest reads as canopy: sparse tall pieces inside thick walls.
        if (organic && !indoor && rng.chance(0.012)) put("tall", x + 0.5, y + 0.9, { scale: rng.range(1.1, 1.6), sway: true }, "back");
        continue;
      }
      if (indoor) {
        // North wall faces get wall pieces and the odd torch.
        if (floor(x, y + 1) && rng.chance(0.09)) put("wall", x + 0.5, y + 0.95, { scale: rng.range(0.9, 1.1) }, "back");
        else if (floor(x, y + 1) && rng.chance(0.04)) put("light", x + 0.5, y + 0.95, { light: { r: 4, color } }, "back");
        else if (floor(x, y + 1) && rng.chance(0.03)) put("hanging", x + 0.5, y + 0.95, { scale: 1 }, "back");
      } else if (rng.chance(organic ? 0.08 : 0.04)) {
        put(organic ? "tall" : "rock", x + 0.5, y + 0.9, { scale: rng.range(0.9, 1.5), sway: organic }, "mid");
      }
    }

  // Ground clusters on open floor away from the route and spawns.
  for (let y = 2; y < H - 2; y += 1)
    for (let x = 2; x < W - 2; x += 1) {
      const k = y * W + x;
      if (!floor(x, y) || onRoute.has(k) || occupied.has(k) || kit.keep.has(k)) continue;
      if (!rng.chance(indoor ? 0.006 : 0.009)) continue;
      const cx = x + 0.5, cy = y + 0.5;
      if (indoor) {
        put(rng.chance(0.6) ? "container" : "rock", cx, cy, { scale: rng.range(0.8, 1.1) });
        if (rng.chance(0.5)) put("small", cx + 0.9, cy + 0.4, { scale: 0.7 });
      } else {
        put("bush", cx, cy, { sway: organic, scale: rng.range(0.8, 1.2) });
        put("small", cx + rng.range(0.7, 1.3), cy + rng.range(-0.4, 0.6), { sway: organic, scale: 0.7 });
        if (rng.chance(0.25)) put("small", cx - rng.range(0.6, 1.2), cy + rng.range(-0.3, 0.5), { sway: organic, scale: 0.6 });
        if (rng.chance(0.1)) put("rock", cx + 1.6, cy - 0.6, { scale: 0.9 });
      }
    }

  // Paths framed by tall pieces and lit at night.
  let next = 0;
  b.route.forEach((p, i) => {
    if (i < next) return;
    next = i + rng.int(9, 14);
    const side = rng.sign();
    const tx = Math.floor(p.x) + side * 2, ty = Math.floor(p.y);
    if (floor(tx, ty) && !occupied.has(ty * W + tx) && !kit.keep.has(ty * W + tx)) {
      if (dark && rng.chance(0.5)) put("light", tx + 0.5, ty + 0.5, { light: { r: 4.5, color } });
      else if (!indoor && rng.chance(0.5)) put("tall", tx + 0.5, ty + 0.5, { sway: organic, scale: rng.range(1, 1.3) });
    }
  });

  // Calm zones: furniture and containers in corners; lights in the dark.
  for (const z of kit.zones) {
    if (z.mood !== "calm") continue;
    const corners = [[z.x + 1, z.y + 1], [z.x + z.w - 2, z.y + 1], [z.x + 1, z.y + z.h - 2], [z.x + z.w - 2, z.y + z.h - 2]];
    for (const [x, y] of corners) {
      if (!floor(x!, y!) || occupied.has(y! * W + x!) || kit.keep.has(y! * W + x!)) continue;
      if (rng.chance(0.6)) put(indoor ? "furniture" : "container", x! + 0.5, y! + 0.5);
    }
    if (dark) put("light", z.x + z.w / 2 + 2.5, z.y + z.h / 2 - 1.5, { light: { r: 5, color } });
  }

  // Water edges.
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++)
      if (b.get(x, y) === Tile.Water && (floor(x + 1, y) || floor(x - 1, y) || floor(x, y + 1) || floor(x, y - 1)) && rng.chance(0.08))
        put("water", x + 0.5, y + 0.5, { sway: true });

  // Spread glowing pieces through dark open ground.
  if (dark) {
    for (let y = 3; y < H - 3; y += 11)
      for (let x = 3; x < W - 3; x += 11) {
        const cx = x + rng.int(0, 4), cy = y + rng.int(0, 4);
        if (floor(cx, cy) && !occupied.has(cy * W + cx) && !onRoute.has(cy * W + cx) && rng.chance(0.4)) put("light", cx + 0.5, cy + 0.5, { light: { r: 3.5, color }, scale: 0.8 });
      }
  }
}
