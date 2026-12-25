import { Tile, type Area, type GameSpec, type Rect, type Vec2 } from "@gen/spec";
import { doorCells, topReach, topTouch } from "../check/top";
import { sideReach, sideTouch } from "../check/side";
import { jumper, maxRise } from "../physics";

export interface Way {
  at: Vec2;
  rect: Rect;
  cells: [number, number][];
  platform: [number, number][];
  door?: { x: number; y: number; w: number; h: number };
}

const DIRS = [[0, -1], [-1, 0], [1, 0], [0, 1]] as const;
const LEDGE = 4;
const HEADROOM = 4;
const RUN_UP = 4;
const SITE_ROOM = 2;

const shutDoors = (spec: GameSpec, a: Area) =>
  new Set(a.spawns.filter((s) => s.kind === "object" && (s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type) === "door" && (s.props?.gate || spec.objects.find((o) => o.id === s.ref)?.gate)).map((s) => s.uid));

const inRect = (r: Rect, x: number, y: number, pad = 0) => x >= r.x - pad && x < r.x + r.w + pad && y >= r.y - pad && y < r.y + r.h + pad;

export function lockedRoom(a: Area, x: number, y: number): boolean {
  return a.rooms.some((r) => (r.lock || r.seal) && inRect(r.rect, x, y, 1));
}

export type Reached = (at: Vec2) => boolean;

export function reachedFrom(spec: GameSpec, a: Area, from: Vec2): Reached {
  const abilities = new Set<string>(spec.player.abilities);
  const closed = shutDoors(spec, a);
  if (a.view === "side") {
    const j = jumper(spec.player, [...abilities].sort());
    const reach = sideReach(a, j, { abilities, closed }, from);
    return (p) => sideTouch(reach, p.x, p.y, 1);
  }
  const seen = topReach(a, { abilities, closed }, from);
  return (p) => topTouch(seen, a, p.x, p.y, 1);
}

function topWays(spec: GameSpec, a: Area, from: Vec2): Way[] {
  const seen = topReach(a, { abilities: new Set(spec.player.abilities), closed: shutDoors(spec, a) }, from);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= a.w || y >= a.h ? -1 : a.tiles[y * a.w + x]!);
  const floor = (x: number, y: number) => at(x, y) === Tile.Empty && !!seen[y * a.w + x];
  const doors = new Set(a.spawns.filter((s) => s.kind === "object" && s.props?.w && s.props.h).flatMap((s) => doorCells(s).map(([x, y]) => y * a.w + x)));
  const out: Way[] = [];
  for (let y = 4; y < a.h - 4; y++)
    for (let x = 4; x < a.w - 4; x++) {
      if (!floor(x, y) || lockedRoom(a, x, y)) continue;
      for (const [dx, dy] of DIRS) {
        const px = dy ? 1 : 0, py = dx ? 1 : 0;
        const cell = (k: number, side: number): [number, number] => [x + dx * k + px * side, y + dy * k + py * side];
        if (![0, -1, -2].every((k) => [0, 1].every((s) => floor(...cell(k, s)) && !doors.has(cell(k, s)[1] * a.w + cell(k, s)[0])))) continue;
        if (![1, 2, 3].every((k) => [-1, 0, 1, 2].every((s) => at(...cell(k, s)) === Tile.Solid))) continue;
        const cells = [1, 2].flatMap((k) => [0, 1].map((s) => cell(k, s)));
        const [mx, my] = cell(1, 0), [ex, ey] = cell(2, 0);
        const mouth = { x: mx + (px ? 1 : 0.5), y: my + (py ? 1 : 0.5) };
        if (a.spawns.some((s) => Math.hypot(s.x - mouth.x, s.y - mouth.y) < 2.2)) continue;
        if (a.exits.some((e) => inRect(e.rect, mouth.x, mouth.y, 5))) continue;
        out.push({
          at: { x: mouth.x - dx * 2.5, y: mouth.y - dy * 2.5 },
          rect: { x: ex, y: ey, w: px ? 2 : 1, h: py ? 2 : 1 },
          cells, platform: [],
          door: { ...mouth, w: px ? 2 : 1, h: py ? 2 : 1 },
        });
      }
    }
  return out;
}

function sideWays(spec: GameSpec, a: Area, from: Vec2, runUp: number): Way[] {
  const j = jumper(spec.player, [...spec.player.abilities].sort());
  const reach = sideReach(a, j, { abilities: new Set(spec.player.abilities), closed: shutDoors(spec, a) }, from);
  const rise = Math.min(3, maxRise(j, 1));
  if (rise < 2) return [];
  const out: Way[] = [];
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= a.w || y >= a.h ? -1 : a.tiles[y * a.w + x]!);
  for (let y = rise + HEADROOM + 1; y < a.h; y++)
    for (let x = 2; x < a.w - LEDGE - 3; x++) {
      const x1 = x + LEDGE + 1;
      let ok = true;
      for (let c = x - runUp; ok && c <= x1 + runUp; c++) ok = reach.stand.has(y * a.w + c) && at(c, y) === Tile.Solid;
      for (let r = y - rise - HEADROOM; ok && r < y; r++) for (let c = x - 1; ok && c <= x1 + 1; c++) ok = at(c, r) === Tile.Empty;
      if (!ok || lockedRoom(a, x + 2, y - 1)) continue;
      const box = { x: x - 1, y: y - rise - HEADROOM, w: LEDGE + 4, h: rise + HEADROOM + 1 };
      if (a.spawns.some((s) => inRect(box, s.x, s.y - 0.5) || s.props?.path?.some((p) => inRect(box, p.x, p.y, 1)))) continue;
      if (a.exits.some((e) => inRect(e.rect, x + 2, y - 2, 6))) continue;
      out.push({
        at: { x: x + 0.5, y },
        rect: { x: x + LEDGE - 1, y: y - rise - 3, w: 2, h: 3 },
        cells: [],
        platform: Array.from({ length: LEDGE }, (_, k): [number, number] => [x + 1 + k, y - rise]),
      });
    }
  return out;
}

export const mouthOf = (w: Way): Vec2 => ({ x: w.rect.x + w.rect.w / 2, y: w.rect.y + w.rect.h / 2 });

const clearOfSites = (a: Area) => (w: Way): boolean =>
  !a.sites?.some((s) => [w.at, mouthOf(w)].some((p) => inRect(s.rect, p.x, p.y, SITE_ROOM)));

export function waysOf(spec: GameSpec, a: Area, from: Vec2): Way[] {
  const clear = clearOfSites(a);
  if (a.view !== "side") return topWays(spec, a, from).filter(clear);
  const roomy = sideWays(spec, a, from, RUN_UP).filter(clear);
  return roomy.length ? roomy : sideWays(spec, a, from, 0).filter(clear);
}

export function beforeSites(spec: GameSpec, a: Area, from: Vec2): Reached {
  const sites = a.sites?.filter((s) => s.required) ?? [];
  if (!sites.length) return () => false;
  const tiles = a.tiles.slice();
  for (const { rect, entry } of sites)
    for (let y = rect.y; y < rect.y + rect.h; y++)
      for (let x = rect.x; x < rect.x + rect.w; x++) if (!entry || Math.abs(x + 0.5 - entry.x) > SITE_ROOM || Math.abs(y + 0.5 - entry.y) > SITE_ROOM + 1) tiles[y * a.w + x] = Tile.Solid;
  return reachedFrom(spec, { ...a, tiles }, from);
}
