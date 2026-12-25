import { Tile, type Area, type Decor, type ScarKind } from "@gen/spec";
import { SCAR_PIECES, seeded } from "@gen/design";
import { SCAR_TINTS } from "./tints";

export interface FlatPiece {
  key: string;
  variant: number;
  x: number;
  y: number;
  flip: boolean;
}

export interface Dressed {
  area: Area;
  flats: FlatPiece[];
  smoke: { x: number; y: number }[];
}

const MAX_UPRIGHT = 90;
const MAX_FLAT = 260;
const MAX_SMOKE = 14;
const LIT: Partial<Record<ScarKind, { r: number; color: string }>> = { burned: { r: 5, color: "#ff7a2e" }, occupied: { r: 4, color: "#ff8f45" }, rebuilt: { r: 4, color: "#ffd99a" } };
const HOUSE = /^landmark:|:structure\b/;

export function dressScars(area: Area): Dressed {
  const kinds = area.open ? [] : (area.scarred ?? []);
  const out: Dressed = { area, flats: [], smoke: [] };
  if (!kinds.length) return out;
  const glow = LIT[kinds[kinds.length - 1]!];
  const decor: Decor[] = area.decor.map((d) => (glow && HOUSE.test(d.key) && !d.light ? { ...d, light: glow } : d));
  for (const kind of kinds) {
    const spots = area.view === "top" ? topSpots(area, kind) : sideSpots(area, kind);
    const r = seeded(`${area.id}:${kind}:pieces`), p = SCAR_PIECES[kind], t = SCAR_TINTS[kind];
    const pick = (list: readonly string[]) => list[Math.floor(r() * list.length)]!;
    if (area.view === "top") {
      for (const s of spots.floor) {
        if (out.flats.length >= MAX_FLAT) break;
        if (r() < t.flats) out.flats.push({ key: `scar:${kind}:${pick(p.flat)}`, variant: Math.floor(r() * 4), x: s.x + r(), y: s.y + r(), flip: r() < 0.5 });
      }
    }
    const used: { x: number; y: number }[] = [];
    for (const s of spots.stand) {
      if (used.length >= MAX_UPRIGHT) break;
      if (r() > t.uprights * (s.edge ? 2.4 : area.view === "top" ? 0.55 : 2.4)) continue;
      const x = s.x + 0.5, y = s.y + (area.view === "top" ? 0.85 : 0);
      if (used.some((u) => Math.abs(u.x - x) < 2.2 && Math.abs(u.y - y) < 1.8)) continue;
      used.push({ x, y });
      decor.push({ key: `scar:${kind}:${pick(p.upright)}`, x, y, layer: area.view === "top" ? "mid" : "back", scale: 0.85 + r() * 0.3, flip: r() < 0.5 });
    }
    if (p.air.length) {
      const homes = area.decor.filter((d) => HOUSE.test(d.key)).map((d) => ({ x: d.x, y: d.y - 1.4 }));
      for (const s of [...homes, ...used.filter((_, i) => i % 5 === 2)]) if (out.smoke.length < MAX_SMOKE && (kind === "burned" || r() < 0.3)) out.smoke.push(s);
    }
  }
  out.area = { ...area, decor };
  return out;
}

interface Spots {
  floor: { x: number; y: number }[];
  stand: { x: number; y: number; edge: boolean }[];
}

function clearance(area: Area): (x: number, y: number) => boolean {
  const near = [...area.spawns, ...area.decor.filter((d) => HOUSE.test(d.key))];
  return (x, y) => near.every((s) => Math.abs(s.x - x - 0.5) > 1.6 || Math.abs(s.y - y - 0.5) > 1.6);
}

function shuffled<T>(list: T[], seed: string): T[] {
  const r = seeded(seed);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

function topSpots(area: Area, kind: ScarKind): Spots {
  const { w, h } = area, counts = new Map<number, number>();
  for (const f of area.floor ?? []) if (f) counts.set(f, (counts.get(f) ?? 0) + 1);
  const base = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Solid : area.tiles[y * w + x]!);
  const path = (x: number, y: number) => { const f = area.floor?.[y * w + x] ?? 0; return !!f && f !== base; };
  const clear = clearance(area);
  const out: Spots = { floor: [], stand: [] };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(x, y) !== Tile.Empty) continue;
    out.floor.push({ x, y });
    if (path(x, y) || path(x, y + 1) || path(x - 1, y) || path(x + 1, y) || !clear(x, y)) continue;
    let walls = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (at(x + dx, y + dy) === Tile.Solid) walls++;
    out.stand.push({ x, y, edge: walls > 0 });
  }
  shuffled(out.floor, `${area.id}:${kind}:floor`);
  shuffled(out.stand, `${area.id}:${kind}:stand`);
  return out;
}

function sideSpots(area: Area, kind: ScarKind): Spots {
  const { w, h } = area, clear = clearance(area), out: Spots = { floor: [], stand: [] };
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? Tile.Solid : area.tiles[y * w + x]!);
  for (let y = 2; y < h; y++) for (let x = 1; x < w - 1; x++) {
    if (at(x, y) !== Tile.Solid || at(x, y - 1) !== Tile.Empty || at(x, y - 2) !== Tile.Empty) continue;
    if (at(x - 1, y) !== Tile.Solid || at(x + 1, y) !== Tile.Solid || !clear(x, y - 1)) continue;
    out.stand.push({ x, y, edge: false });
  }
  shuffled(out.stand, `${area.id}:${kind}:stand`);
  return out;
}

