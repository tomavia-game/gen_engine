/**
 * Map-style preview of an open area as a PPM image (convert to PNG with
 * ImageMagick): ground tinted by district, water, cliffs, roads by kind,
 * buildings shaded by height, blocks by kind, crossings, points of interest
 * with their doors, spawns and the road graph.
 */
import { Tile, type Area, type BuiltWorld } from "@gen/spec";

type RGB = [number, number, number];

const DISTRICT_TINT: RGB[] = [[96, 128, 72], [120, 112, 80], [84, 110, 120], [126, 96, 104], [104, 124, 98], [118, 118, 118], [98, 92, 128], [130, 110, 70]];
const BLOCK_RGB: Record<string, RGB> = {
  tree: [34, 92, 40], plant: [140, 190, 80], rock: [150, 150, 150], ore: [200, 120, 70], soil: [140, 100, 60],
  built: [180, 150, 100], station: [200, 180, 60], light: [255, 220, 100], seal: [230, 40, 200],
};

export function renderOpenPpm(world: BuiltWorld, area: Area, scale = 3, blockKinds: Record<string, string> = {}): Buffer {
  const o = area.open!;
  const W = area.w * scale, H = area.h * scale;
  const px = new Uint8Array(W * H * 3);
  const set = (x: number, y: number, c: RGB, a = 1) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    px[i] = px[i]! * (1 - a) + c[0] * a;
    px[i + 1] = px[i + 1]! * (1 - a) + c[1] * a;
    px[i + 2] = px[i + 2]! * (1 - a) + c[2] * a;
  };
  const rect = (x: number, y: number, w: number, h: number, c: RGB, a = 1) => {
    for (let yy = Math.floor(y); yy < y + h; yy++) for (let xx = Math.floor(x); xx < x + w; xx++) set(xx, yy, c, a);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, a);
  };
  const cols = Math.ceil(area.w / o.districtCell);
  const blocks = world.blocks ?? [""];
  for (let y = 0; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const i = y * area.w + x;
      const t = area.tiles[i]!;
      const di = o.districtMap[Math.floor(y / o.districtCell) * cols + Math.floor(x / o.districtCell)]!;
      const tint = DISTRICT_TINT[di % DISTRICT_TINT.length]!;
      const key = area.materials[area.floor?.[i] ?? 0]?.key ?? "";
      const e = o.elev?.[i] ?? 1;
      const shade = Math.max(0.75, Math.min(1.3, 0.85 + e * 0.04));
      let c: RGB = [tint[0] * shade, tint[1] * shade, tint[2] * shade];
      if (key.endsWith(":road")) c = [58, 58, 64];
      else if (key.endsWith(":sidewalk")) c = [150, 146, 136];
      else if (key.endsWith(":path")) c = [168, 140, 96];
      else if (key.endsWith(":platform")) c = [140, 100, 60];
      else if (key === "terrain:meadow:floor" && !key.startsWith(`terrain:${area.biome}`)) c = [92, 150, 70];
      if (t === Tile.Water) c = key.endsWith(":sky") ? [196, 224, 246] : [40, 96, 170];
      if (t === Tile.Low) c = [120, 100, 70];
      if (t === Tile.Solid) {
        const mk = area.materials[area.mat[i] ?? 0]?.key ?? "";
        c = mk.endsWith(":roof") ? [160, 120, 100] : [80, 70, 60];
      }
      const bk = o.block[i] ? blocks[o.block[i]!] ?? "" : "";
      if (bk) c = BLOCK_RGB[blockKinds[bk] ?? (bk.startsWith("seal_") ? "seal" : "rock")] ?? [255, 0, 255];
      rect(x * scale, y * scale, scale, scale, c);
    }
  // Buildings: shade by floors, outline.
  for (const b of o.buildings) {
    const f = Math.min(12, b.floors);
    const c: RGB = [200 - f * 9, 170 - f * 8, 150 - f * 6];
    rect(b.rect.x * scale, b.rect.y * scale, b.rect.w * scale, b.rect.h * scale, b.poi ? [230, 190, 60] : c);
    line(b.rect.x * scale, b.rect.y * scale, (b.rect.x + b.rect.w) * scale - 1, b.rect.y * scale, [40, 30, 30]);
    line(b.rect.x * scale, (b.rect.y + b.rect.h) * scale - 1, (b.rect.x + b.rect.w) * scale - 1, (b.rect.y + b.rect.h) * scale - 1, [40, 30, 30]);
    line(b.rect.x * scale, b.rect.y * scale, b.rect.x * scale, (b.rect.y + b.rect.h) * scale - 1, [40, 30, 30]);
    line((b.rect.x + b.rect.w) * scale - 1, b.rect.y * scale, (b.rect.x + b.rect.w) * scale - 1, (b.rect.y + b.rect.h) * scale - 1, [40, 30, 30]);
  }
  // District borders.
  for (let y = 0; y < area.h; y++)
    for (let x = 1; x < area.w; x++) {
      const a = o.districtMap[Math.floor(y / o.districtCell) * cols + Math.floor(x / o.districtCell)];
      const b = o.districtMap[Math.floor(y / o.districtCell) * cols + Math.floor((x - 1) / o.districtCell)];
      if (a !== b) rect(x * scale - 1, y * scale, 1, scale, [255, 255, 255], 0.35);
    }
  for (let y = 1; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const a = o.districtMap[Math.floor(y / o.districtCell) * cols + Math.floor(x / o.districtCell)];
      const b = o.districtMap[Math.floor((y - 1) / o.districtCell) * cols + Math.floor(x / o.districtCell)];
      if (a !== b) rect(x * scale, y * scale - 1, scale, 1, [255, 255, 255], 0.35);
    }
  // Road graph.
  for (const e of o.roads.edges) {
    const a = o.roads.nodes[e.a]!, b = o.roads.nodes[e.b]!;
    const c: RGB = e.kind === "avenue" ? [255, 220, 90] : e.kind === "street" ? [230, 230, 230] : e.kind === "water" ? [120, 200, 255] : [200, 160, 110];
    line(a.x * scale, a.y * scale, b.x * scale, b.y * scale, c, 0.55);
  }
  for (const n of o.roads.nodes) rect(n.x * scale - 1, n.y * scale - 1, 2, 2, [255, 255, 255], 0.5);
  // Spawns.
  for (const s of area.spawns) {
    const c: RGB = s.kind === "npc" ? [0, 230, 255] : s.kind === "vehicle" ? (s.props?.owned ? [0, 255, 120] : [255, 120, 200]) : s.kind === "enemy" ? [255, 50, 50] : s.kind === "boss" ? [255, 0, 255] : s.objectType === "door" || s.props?.gate ? [255, 140, 0] : [255, 230, 0];
    const r = s.props?.w ? Math.max(s.props.w, s.props.h ?? 1) * scale / 2 : scale * 0.8;
    if (s.props?.w) rect((s.x - s.props.w / 2) * scale, (s.y - (s.props.h ?? 1) / 2) * scale, s.props.w * scale, (s.props.h ?? 1) * scale, c, 0.9);
    else rect(s.x * scale - r, s.y * scale - r, r * 2, r * 2, c);
  }
  // Points of interest: a ring at the site, a dot at the door.
  for (const p of o.pois) {
    const r = 2.5 * scale;
    line(p.x * scale - r, p.y * scale - r, p.x * scale + r, p.y * scale - r, [255, 255, 255]);
    line(p.x * scale - r, p.y * scale + r, p.x * scale + r, p.y * scale + r, [255, 255, 255]);
    line(p.x * scale - r, p.y * scale - r, p.x * scale - r, p.y * scale + r, [255, 255, 255]);
    line(p.x * scale + r, p.y * scale - r, p.x * scale + r, p.y * scale + r, [255, 255, 255]);
    rect(p.door!.x * scale - 2, p.door!.y * scale - 2, 4, 4, [255, 60, 220]);
  }
  for (const e of area.exits) rect(e.rect.x * scale, e.rect.y * scale, e.rect.w * scale, e.rect.h * scale, [0, 255, 0], 0.8);
  const st = area.anchors.start;
  if (st) { line(st.x * scale - 6, st.y * scale, st.x * scale + 6, st.y * scale, [0, 255, 0]); line(st.x * scale, st.y * scale - 6, st.x * scale, st.y * scale + 6, [0, 255, 0]); }
  const head = Buffer.from(`P6\n${W} ${H}\n255\n`, "ascii");
  return Buffer.concat([head, Buffer.from(px)]);
}
