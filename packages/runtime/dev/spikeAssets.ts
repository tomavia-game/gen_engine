/**
 * Ad-hoc manifest entries for the spike art in library/_spike, so the
 * renderer can be developed against real painted sprites before the asset
 * library lands. Frame rectangles were measured by alpha-trimming each cell.
 */
import type { Asset, Frame, ResolvedAssets } from "@gen/spec";

type Cell = [w: number, h: number, x: number, y: number];

// Trimmed boxes inside each cell (w, h, offset x, offset y).
const POSE: Cell[] = [[346, 492, 73, 20], [348, 431, 42, 23], [369, 427, 49, 27], [392, 374, 59, 0], [503, 425, 9, 25], [432, 419, 0, 31]];
const PROPS: Cell[] = [[329, 327, 12, 11], [313, 335, 0, 6], [317, 255, 8, 80], [319, 266, 16, 75], [315, 288, 12, 0], [310, 291, 9, 50], [288, 317, 53, 0], [341, 187, 0, 82], [282, 318, 0, 0]];
const ICONS: Cell[] = [[183, 229, 43, 27], [188, 220, 33, 36], [197, 234, 37, 22], [204, 241, 35, 15], [190, 256, 30, 0], [184, 256, 40, 0], [212, 220, 21, 0], [210, 256, 39, 0], [210, 256, 34, 0], [191, 256, 47, 0], [199, 250, 43, 6], [179, 256, 36, 0], [228, 215, 20, 0], [215, 239, 25, 0], [247, 214, 0, 0], [223, 190, 20, 0]];

function cellFrame(cells: Cell[], i: number, cols: number, size: number, centerPivot: boolean, pivotMid = false): Frame {
  let [w, h, ox, oy] = cells[i]!;
  // Boxes that touch the cell edge picked up slivers of the neighbouring sprite; trim them off.
  if (!centerPivot) {
    if (ox <= 1) {
      ox += 14;
      w -= 14;
    }
    if (ox + w >= size - 1) w -= 14;
  }
  const c = i % cols, r = Math.floor(i / cols);
  // Characters pivot on the cell centre so frames with a swung sword don't shift the body.
  const px = centerPivot ? size / 2 - ox : w / 2;
  return { x: c * size + ox, y: r * size + oy, w, h, px, py: pivotMid ? h / 2 : h };
}

function asset(id: string, kind: Asset["kind"], file: string, frames: Asset["frames"], tiles: number, extra: Partial<Asset> = {}): Asset {
  return {
    id, kind, name: id, tags: [], desc: id, biomes: [], file, w: 1024, h: 1024, frames, tiles,
    facing: "none", hue: 0, hueShare: 0, colors: [], roles: [], source: { model: "spike", sheet: file, batch: "spike" }, ...extra,
  };
}

export function spikeAssets(base: string): ResolvedAssets {
  const pose = (i: number) => cellFrame(POSE, i, 3, 512, true);
  const knight = asset("spike_knight", "character", "_spike/pose_sheet.webp", {
    idle: [pose(0)], walk: [pose(1), pose(2)], jump: [pose(3)], attack: [pose(4)], hurt: [pose(5)],
  }, 1.95, { facing: "right", hue: 5, w: 1536, h: 1024 });
  const hero = asset("spike_hero", "character", "_spike/hero_single.webp", { idle: [{ x: 91, y: 13, w: 695, h: 997, px: 347, py: 997 }] }, 1.85, { facing: "right", hue: 5 });
  const prop = (i: number, id: string, tiles: number, extra: Partial<Asset> = {}) =>
    asset(id, "prop", "_spike/props_sheet.webp", { idle: [cellFrame(PROPS, i, 3, 341, false)] }, tiles, extra);
  const icon = (i: number, id: string, kind: Asset["kind"] = "item", tiles = 0.8) =>
    asset(id, kind, "_spike/icons_sheet.webp", { idle: [cellFrame(ICONS, i, 4, 256, false, kind === "weapon")] }, tiles);
  const list: Asset[] = [
    knight, hero,
    prop(0, "spike_oak", 4.6), prop(1, "spike_pine", 4.8), prop(2, "spike_berrybush", 1.5), prop(3, "spike_rock", 1.4),
    prop(4, "spike_stump", 1.3), prop(5, "spike_fern", 1.4), prop(6, "spike_sign", 1.5), prop(7, "spike_log", 1.0),
    prop(8, "spike_lantern", 2.6, { light: { r: 4.5, color: "#ffc66b" } }),
    icon(0, "spike_coin"), icon(1, "spike_heart"), icon(2, "spike_gem"), icon(3, "spike_key"), icon(4, "spike_potion"),
    icon(6, "spike_sword", "weapon", 1.1),
    asset("spike_floor", "texture", "_spike/tex_floor.webp", {}, 4, { tile: "xy" }),
  ];
  const assets: Record<string, Asset> = {};
  for (const a of list) assets[a.id] = a;
  const slots: ResolvedAssets["slots"] = {
    player: { asset: "spike_knight" },
    "npc:old_tamsin": { asset: "spike_hero", hue: 140 },
    "npc:wren": { asset: "spike_hero", hue: -100 },
    "enemy:frost_mite": { asset: "spike_hero", hue: -160, tint: "#d8e8ff", scale: 0.8 },
    "item:ember_shard": { asset: "spike_gem", hue: -170 },
    "item:coin": { asset: "spike_coin" },
    "item:heart": { asset: "spike_heart" },
    "item:beacon_key": { asset: "spike_key" },
    "item:warm_tea": { asset: "spike_potion" },
    "weapon:watch_blade": { asset: "spike_sword" },
    "weapon:fox_blade": { asset: "spike_sword" },
    "terrain:village:floor": { asset: "spike_floor" },
    "terrain:forest:floor": { asset: "spike_floor" },
  };
  for (const biome of ["forest", "village", "meadow", "swamp"]) {
    slots[`prop:${biome}:tall`] = { asset: "spike_oak", alts: ["spike_pine"] };
    slots[`prop:${biome}:bush`] = { asset: "spike_berrybush", alts: ["spike_fern"] };
    slots[`prop:${biome}:rock`] = { asset: "spike_rock", alts: ["spike_stump", "spike_log"] };
    slots[`prop:${biome}:sign`] = { asset: "spike_sign" };
    slots[`prop:${biome}:light`] = { asset: "spike_lantern" };
  }
  return { base, slots, assets };
}
