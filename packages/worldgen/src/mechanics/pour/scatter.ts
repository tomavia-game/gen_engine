import { STUFF_DRESS, Stuff, Tile, dressFor, type Area, type StuffLink, type SubstanceId } from "@gen/spec";
import type { Rng } from "../../rng";

const SPACED = { exit: 3, start: 3, person: 2, object: 1.5, site: 1, edge: 3, boss: 12 } as const;

function quiet(area: Area): Uint8Array {
  const off = new Uint8Array(area.w * area.h);
  const mark = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(area.h, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(area.w, Math.ceil(x1)); x++) off[y * area.w + x] = 1;
  };
  const round = (p: { x: number; y: number }, r: number) => mark(p.x - r, p.y - r - (area.view === "side" ? 1 : 0), p.x + r, p.y + r);
  for (const e of area.exits) mark(e.rect.x - SPACED.exit, e.rect.y - SPACED.exit, e.rect.x + e.rect.w + SPACED.exit, e.rect.y + e.rect.h + SPACED.exit);
  for (const p of Object.values(area.anchors)) round(p, SPACED.start);
  for (const s of area.spawns) if (s.kind === "npc") round(s, SPACED.person);
    else if (s.kind === "object") round(s, SPACED.object + (s.props?.w ?? 1) / 2);
  for (const b of area.spawns) if (b.kind === "boss") {
    const room = area.rooms.find((r) => r.id === b.room || (b.x >= r.rect.x && b.x < r.rect.x + r.rect.w && b.y >= r.rect.y && b.y <= r.rect.y + r.rect.h));
    if (room) mark(room.rect.x, room.rect.y, room.rect.x + room.rect.w, room.rect.y + room.rect.h + 1);
    round(b, SPACED.boss);
  }
  for (const p of area.pads ?? []) round(p, SPACED.object);
  for (const s of area.sites ?? []) mark(s.rect.x - SPACED.site, s.rect.y - SPACED.site, s.rect.x + s.rect.w + SPACED.site, s.rect.y + s.rect.h + SPACED.site);
  return off;
}

const deadly = (t: number | undefined): boolean => t === Tile.Pit || t === Tile.Hazard || t === Tile.Water;

interface Ground {
  area: Area;
  stuff: number[];
  links: StuffLink[];
  off: Uint8Array;
  rng: Rng;
}

const sound = (g: Ground, x: number, y: number): boolean => {
  const { area } = g;
  const i = y * area.w + x;
  if (x < 1 || y < 3 || x >= area.w - 1 || y >= area.h - 2) return false;
  return area.tiles[i] === Tile.Solid && area.tiles[i - area.w] === Tile.Empty && area.tiles[i - 2 * area.w] === Tile.Empty && !g.off[i - area.w] && !g.stuff[i] && !g.stuff[i - area.w];
};

function flat(g: Ground, x: number, y: number): [number, number] {
  let a = x;
  let b = x;
  while (sound(g, a - 1, y)) a--;
  while (sound(g, b + 1, y)) b++;
  return [a, b];
}

function sidePatch(g: Ground, x: number, y: number, kind: number): boolean {
  const { area, stuff, rng } = g;
  if (!sound(g, x, y)) return false;
  const [a, b] = flat(g, x, y);
  const pad = kind === Stuff.Oil ? 3 : kind === Stuff.Water ? 2 : 0;
  const len = Math.min(b - a + 1 - pad * 2, kind === Stuff.Water ? rng.int(2, 4) : rng.int(3, 7));
  if (len < 2) return false;
  const from = Math.max(a + pad, Math.min(b - pad - len + 1, x - (len >> 1)));
  for (let c = from; c < from + len; c++) {
    const floor = y * area.w + c;
    if (kind === Stuff.Metal) stuff[floor] = kind;
    else if (kind === Stuff.Water) {
      if (area.tiles[floor + area.w] !== Tile.Solid) return false;
      area.tiles[floor] = Tile.Empty;
      stuff[floor] = kind;
    } else stuff[floor - area.w] = kind;
  }
  if (kind === Stuff.Water) area.decor = area.decor.filter((d) => d.x < from - 0.5 || d.x > from + len + 0.5 || Math.abs(d.y - y) > 1.5);
  return true;
}

function topPatch(g: Ground, x: number, y: number, kind: number): boolean {
  const { area, stuff, rng } = g;
  const { w } = area;
  const nearEdge = (i: number) => {
    const cx = i % w;
    const cy = Math.floor(i / w);
    for (let dy = -SPACED.edge; dy <= SPACED.edge; dy++) for (let dx = -SPACED.edge; dx <= SPACED.edge; dx++) {
      if (cx + dx >= 0 && cx + dx < w && cy + dy >= 0 && cy + dy < area.h && deadly(area.tiles[i + dy * w + dx])) return true;
    }
    return false;
  };
  const free = (i: number) => area.tiles[i] === Tile.Empty && !g.off[i] && !stuff[i] && (kind !== Stuff.Oil || !nearEdge(i));
  const at = y * w + x;
  if (!free(at)) return false;
  const size = rng.int(6, 16);
  const cells = [at];
  const seen = new Set(cells);
  for (let k = 0; k < cells.length && cells.length < size; k++) {
    const c = cells[k]!;
    for (const j of rng.shuffle([c - 1, c + 1, c - w, c + w])) {
      if (seen.has(j) || !free(j) || cells.length >= size) continue;
      seen.add(j);
      if (rng.chance(0.75)) cells.push(j);
    }
  }
  if (cells.length < 4) return false;
  for (const c of cells) stuff[c] = kind;
  if (kind === Stuff.Oil) lampBy(g, cells);
  return true;
}

function lampBy(g: Ground, cells: readonly number[]): void {
  const { area, stuff } = g;
  for (const c of cells) for (const j of [c - area.w, c - 1, c + 1]) {
    if (area.tiles[j] !== Tile.Solid || stuff[j] || g.off[j]) continue;
    for (const o of [j - 1, j + 1, j - area.w, j + area.w]) if (stuff[o] === Stuff.Oil) stuff[o] = Stuff.None;
    stuff[j] = Stuff.Metal;
    g.links.push({ kind: "flame", cells: [j] });
    return;
  }
}

function platforms(g: Ground): void {
  const { area, stuff, rng } = g;
  for (let y = 1; y < area.h; y++)
    for (let x = 0; x < area.w; x++) {
      const start = y * area.w + x;
      if (area.tiles[start] !== Tile.OneWay || g.off[start]) continue;
      let n = 0;
      while (x + n < area.w && area.tiles[start + n] === Tile.OneWay && !g.off[start + n]) n++;
      if (rng.chance(STUFF_DRESS.platforms)) for (let k = 0; k < n; k++) stuff[start + k] = Stuff.Timber;
      x += n;
    }
}

export type Reached = (tiles: number[]) => ReadonlySet<number>[];

function ponds(g: Ground, reach: Reached): void {
  const { area, stuff } = g;
  const { w } = area;
  if (!area.tiles.includes(Tile.Water)) return;
  const seen = new Set<number>();
  const before = reach(area.tiles);
  let asked = 0;
  for (let i = 0; i < area.tiles.length && asked < STUFF_DRESS.ponds; i++) {
    if (area.tiles[i] !== Tile.Water || seen.has(i)) continue;
    const pond = new Set([i]);
    for (const c of pond) for (const j of [c - 1, c + 1, c - w, c + w]) if (area.tiles[j] === Tile.Water) pond.add(j);
    for (const c of pond) seen.add(c);
    asked++;
    const dry = area.tiles.slice();
    for (const c of pond) dry[c] = area.view === "side" ? Tile.Solid : Tile.Empty;
    const same = reach(dry).every((now, k) => [...now].every((c) => before[k]!.has(c) || pond.has(c)));
    if (same) for (const c of pond) stuff[c] = Stuff.Water;
  }
}

export function scatter(area: Area, substances: readonly SubstanceId[], rng: Rng, reach: Reached, planks = true): void {
  const size = area.w * area.h;
  const stuff = area.stuff ?? new Array<number>(size).fill(Stuff.None);
  const g: Ground = { area, stuff, links: area.links ?? [], off: quiet(area), rng };
  const side = area.view === "side";
  const dress = dressFor(area.biome, substances);
  const total = dress.reduce((n, d) => n + d[1], 0);
  const pick = () => {
    let r = rng.next() * total;
    for (const [k, n] of dress) if ((r -= n) < 0) return k;
    return dress[0]![0];
  };
  if (substances.some((s) => s === "cold" || s === "charge")) ponds(g, reach);
  if (planks && side && dress.some(([k]) => k === Stuff.Timber)) platforms(g);
  const foes = rng.shuffle(area.spawns.filter((s) => s.kind === "enemy"));
  let room = 0;
  for (let i = 0; i < size; i++) if (area.tiles[i] === Tile.Empty && (!side || area.tiles[i + area.w] === Tile.Solid)) room++;
  const want = Math.max(2, Math.min(STUFF_DRESS.most, Math.round(room / (side ? STUFF_DRESS.sideEvery : STUFF_DRESS.topEvery))));
  let made = 0;
  for (let k = 0; k < want * 8 && made < want; k++) {
    const foe = foes[k];
    const x = foe ? Math.floor(foe.x) + rng.int(-2, 2) : rng.int(1, area.w - 2);
    let y = foe ? Math.floor(foe.y) : rng.int(1, area.h - 2);
    if (side) while (y < area.h - 1 && area.tiles[y * area.w + x] !== Tile.Solid) y++;
    const kind = pick();
    if (side && kind === Stuff.Timber) continue;
    if ((side ? sidePatch : topPatch)(g, x, y, kind)) made++;
  }
  area.stuff = stuff;
  if (g.links.length) area.links = g.links;
}
