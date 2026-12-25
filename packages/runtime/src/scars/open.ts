import { Tile, districtAt, type Area, type Decor, type GameSpec, type ScarKind } from "@gen/spec";
import { SCAR_PIECES, seeded } from "@gen/design";
import { ScarArt, scarKey } from "./art";
import { scarGround, type ScarGround } from "./ground";
import type { FlatPiece } from "./dress";
import { SCAR_TINTS } from "./tints";

export interface OpenScars {
  area: Area;
  art: ScarArt;
  smoke: { x: number; y: number }[];
  kindAt(x: number, y: number): ScarKind | null;
  ground(kind: ScarKind): ScarGround | null;
}

export const PATCH = 32;
export const NO_LIGHTS: ReadonlySet<ScarKind> = new Set(["burned", "flooded", "collapsed", "emptied"]);

const PIECES_PER_1000 = { edge: 34, open: 13 } as const;
const MAX_PIECES = 320;
const MAX_SMOKE = 40;
const FLATS = 46;
const GAP = 2.6;
const LIT: Partial<Record<ScarKind, { r: number; color: string }>> = { burned: { r: 5, color: "#ff7a2e" }, occupied: { r: 4, color: "#ff8f45" } };

export function openScars(spec: GameSpec, area: Area): OpenScars | null {
  const o = area.open;
  if (!o?.districts.some((d) => d.scarred?.length)) return null;
  const kinds = new Map<string, ScarKind>();
  for (const d of o.districts) if (d.scarred?.length) kinds.set(d.regionId, d.scarred[d.scarred.length - 1]!);
  const kindAt = (x: number, y: number): ScarKind | null => kinds.get(districtAt(area, x, y)) ?? null;
  const biomes = new Map(o.districts.map((d) => [d.regionId, d.biome]));
  const decor: Decor[] = area.decor.map((d) => {
    const kind = kindAt(d.x, d.y);
    if (!kind || d.key.startsWith("landmark:") || d.key.includes(":structure")) return d;
    const key = scarKey(d.key, [kind], biomes.get(districtAt(area, d.x, d.y)) ?? area.biome);
    return key ? { ...d, key } : d;
  });
  const smoke: OpenScars["smoke"] = [];
  for (const [region, kind] of kinds) pieces(area, region, kind, decor, smoke);
  const art = new ScarArt(spec, area, []);
  const grounds = new Map<ScarKind, ScarGround | null>();
  return {
    area: { ...area, decor, open: { ...o, chunkDecor: chunked(area, decor) } }, art, smoke, kindAt,
    ground(kind) {
      if (!grounds.has(kind)) grounds.set(kind, patch(spec, area, kind, art));
      return grounds.get(kind)!;
    },
  };
}

function chunked(area: Area, decor: readonly Decor[]): number[][] {
  const { chunk } = area.open!;
  const cols = Math.ceil(area.w / chunk), rows = Math.ceil(area.h / chunk);
  const out: number[][] = Array.from({ length: cols * rows }, () => []);
  const at = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v / chunk)));
  decor.forEach((d, i) => out[at(d.y, rows) * cols + at(d.x, cols)]!.push(i));
  return out;
}

function pieces(area: Area, region: string, kind: ScarKind, decor: Decor[], smoke: OpenScars["smoke"]): void {
  const { w, h } = area;
  const roads = area.open!.roads;
  const onRoad = new Uint8Array(w * h);
  for (const e of roads.edges) {
    const a = roads.nodes[e.a]!, b = roads.nodes[e.b]!, r = e.w / 2 + 0.6;
    const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    for (let s = 0; s <= len; s += 0.7) {
      const cx = a.x + ((b.x - a.x) * s) / len, cy = a.y + ((b.y - a.y) * s) / len;
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) onRoad[y * w + x] = 1;
    }
  }
  const doors = [...area.spawns, ...Object.values(area.anchors), ...area.open!.pois.flatMap((p) => [p, ...(p.door ? [p.door] : [])])];
  const near = new Uint8Array(w * h);
  for (const p of doors) for (let y = Math.max(0, Math.floor(p.y) - 2); y <= Math.min(h - 1, p.y + 2); y++) for (let x = Math.max(0, Math.floor(p.x) - 2); x <= Math.min(w - 1, p.x + 2); x++) near[y * w + x] = 1;
  const edge: number[] = [], wide: number[] = [];
  let cells = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (area.tiles[i] !== Tile.Empty || districtAt(area, x + 0.5, y + 0.5) !== region) continue;
    cells++;
    if (onRoad[i] || near[i]) continue;
    (area.tiles[i - 1] === Tile.Solid || area.tiles[i + 1] === Tile.Solid || area.tiles[i - w] === Tile.Solid ? edge : wide).push(i);
  }
  const r = seeded(`${region}:${kind}:open`);
  const list = SCAR_PIECES[kind].upright;
  const used: { x: number; y: number }[] = [];
  const place = (from: number[], share: number) => {
    const most = Math.min(MAX_PIECES, Math.round((cells * share) / 1000));
    for (let t = 0, n = 0; t < most * 6 && n < most && from.length; t++) {
      const i = from[Math.floor(r() * from.length)]!;
      const x = (i % w) + 0.5, y = Math.floor(i / w) + 0.7;
      if (used.some((u) => Math.abs(u.x - x) < GAP && Math.abs(u.y - y) < GAP)) continue;
      used.push({ x, y });
      const light = LIT[kind];
      decor.push({ key: `scar:${kind}:${list[Math.floor(r() * list.length)]!}`, x, y, layer: "mid", scale: 0.85 + r() * 0.4, flip: r() < 0.5, ...(light && r() < 0.16 ? { light } : {}) });
      n++;
    }
  };
  place(edge, PIECES_PER_1000.edge);
  place(wide, PIECES_PER_1000.open);
  if (SCAR_PIECES[kind].air.length) for (const [i, u] of used.entries()) if (i % 5 === 2 && smoke.length < MAX_SMOKE) smoke.push(u);
}

function patch(spec: GameSpec, area: Area, kind: ScarKind, art: ScarArt): ScarGround | null {
  const n = PATCH * PATCH;
  const plain = { ...area, id: `open:${kind}`, w: PATCH, h: PATCH, tiles: new Array(n).fill(Tile.Empty), mat: new Array(n).fill(0), floor: undefined, spawns: [], decor: [], scarred: [kind], open: undefined } as unknown as Area;
  const r = seeded(`open:${kind}:flats`);
  const list = SCAR_PIECES[kind].flat;
  const flats: FlatPiece[] = list.length
    ? Array.from({ length: Math.round(FLATS * Math.min(2, SCAR_TINTS[kind].flats * 12)) }, () => ({ key: `scar:${kind}:${list[Math.floor(r() * list.length)]!}`, variant: Math.floor(r() * 4), x: 1.5 + r() * (PATCH - 3), y: 1.5 + r() * (PATCH - 3), flip: r() < 0.5 }))
    : [];
  return scarGround(spec, plain, undefined, art, flats);
}
