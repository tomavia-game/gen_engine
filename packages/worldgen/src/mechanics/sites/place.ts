import { Phase, Tile, slot, type Area, type Exit, type Site, type SiteCell, type SiteRole, type Spawn, type Vec2 } from "@gen/spec";
import { round2 } from "../../canvas";
import type { Cut } from "./cut";
import { SOURCE_STEP } from "./env";

export interface Piece {
  kind: string;
  role: SiteRole;
  w: number;
  up: number;
  down: number;
  lingers?: boolean;
  seconds(run: number): number;
  place(area: Area, frame: Frame, at: number, id: string): Site;
}

export interface Slab {
  w: number;
  up: number;
  down: number;
  pieces: { piece: Piece; at: number }[];
}

const WAY = 3;

export function slabOf(list: readonly Piece[]): Slab {
  let w = 0;
  const pieces = list.map((piece) => {
    const at = w;
    w += piece.w;
    return { piece, at };
  });
  return { w, up: Math.max(...list.map((p) => p.up)) + 2, down: Math.max(...list.map((p) => p.down)) + 2, pieces };
}

export function pieceOf(cut: Cut): Piece {
  let up = 0;
  let down = 0;
  for (const c of cut.cells.values()) {
    up = Math.max(up, -c.y);
    down = Math.max(down, c.y);
  }
  return {
    kind: cut.kind, role: cut.e.role, w: cut.w, up, down,
    seconds: (run) => planSeconds(cut, run),
    place: (area, frame, at, id) => placeCut(area, cut, at, frame, id),
  };
}

function planSeconds(cut: Cut, run: number): number {
  let t = 0;
  let x = 1.5;
  let y = 0;
  for (const s of cut.plan) {
    t += Math.hypot(s.x - x, s.y - y) / run + (s.do === "go" ? 0.1 : s.do === "wait" ? 2 : 0.7);
    x = s.x;
    y = s.y;
  }
  return t;
}

export interface Frame {
  cell(x: number, y: number): [number, number];
  point(x: number, y: number): Vec2;
  flip: boolean;
}

export const sideFrame = (left: number, floor: number, w: number, mirror: boolean): Frame => ({
  flip: mirror,
  cell: (x, y) => [mirror ? left + w - 1 - x : left + x, floor + y],
  point: (x, y) => ({ x: round2(mirror ? left + w - x : left + x), y: round2(floor + y) }),
});

export const topDownFrame = (cx: number, top: number): Frame => ({
  flip: true,
  cell: (f, l) => [cx - l, top + f],
  point: (f, l) => ({ x: round2(cx + 1 - l), y: round2(top + f) }),
});

export const topFrame = (cx: number, bottom: number): Frame => ({
  flip: false,
  cell: (f, l) => [cx + l, bottom - 1 - f],
  point: (f, l) => ({ x: round2(cx + l), y: round2(bottom - f) }),
});

function material(area: Area, key: string, cap?: string): number {
  const i = area.materials.findIndex((m) => m.key === key && m.cap === cap);
  if (i >= 0) return i;
  area.materials.push(cap ? { key, cap } : { key });
  return area.materials.length - 1;
}

export function matFor(area: Area, t: number): number {
  const b = area.biome;
  if (t === Tile.Solid) return area.view === "side" ? material(area, slot.terrain(b, "ground"), slot.cap(b)) : material(area, slot.terrain(b, "wall"));
  if (t === Tile.OneWay) return material(area, slot.terrain(b, "platform"), slot.cap(b));
  return 0;
}

export const setCell = (area: Area, x: number, y: number, t: number): void => {
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return;
  const i = y * area.w + x;
  area.tiles[i] = t;
  area.mat[i] = matFor(area, t);
  if (area.floor) area.floor[i] = t === Tile.Solid || t === Tile.Pit ? 0 : material(area, slot.terrain(area.biome, "floor"));
};

const onWay = (side: boolean, y: number): boolean => (side ? y >= -WAY && y < 0 : y >= -1 && y <= 1);

function placeCut(area: Area, cut: Cut, at: number, frame: Frame, id: string): Site {
  const side = area.view === "side";
  const cells: SiteCell[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const see = (cx: number, cy: number) => {
    x0 = Math.min(x0, cx);
    y0 = Math.min(y0, cy);
    x1 = Math.max(x1, cx + 1);
    y1 = Math.max(y1, cy + 1);
  };
  const raw = new Map([...cut.cells].map(([k, c]) => [k, c] as const));
  if (side) for (let x = 0; x < cut.w; x++) if (!raw.has(`${x},0`)) raw.set(`${x},0`, { x, y: 0, put: [[Tile.Solid, 0]] });
  for (const c of [...raw.values()].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const [cx, cy] = frame.cell(at + c.x, c.y);
    if (cx < 0 || cy < 0 || cx >= area.w || cy >= area.h) continue;
    see(cx, cy);
    const base = c.put.find(([, p]) => p === Phase.Both)?.[0] ?? Tile.Empty;
    const inside = c.x >= 0 && c.x < cut.w;
    const settled = inside && onWay(side, c.y) ? Tile.Empty : side && c.y === 0 && inside ? Tile.Solid : base;
    setCell(area, cx, cy, settled);
    const i = cy * area.w + cx;
    for (const [t, p] of c.put) if (p !== Phase.Both || t !== settled) cells.push([i, t, p]);
    if (cells.length && cells[cells.length - 1]![0] === i && settled === Tile.Empty && !area.mat[i]) area.mat[i] = matFor(area, Tile.Solid);
  }
  const spawns: Spawn[] = [];
  const borrowed = cut.e.twist === "borrowed";
  const own = (ref: string) => `${id}_${ref}`;
  const add = (kind: Spawn["kind"], type: string, x: number, y: number, props: Spawn["props"]) => {
    const uid = `${id}:${spawns.length}`;
    const q = frame.point(at + x, y);
    const turned = !side && props?.w && props.h ? { w: props.h, h: props.w } : {};
    const p = props && {
      ...props, ...turned,
      ...(props.flag ? { flag: own(props.flag) } : {}),
      ...(props.cuts ? { cuts: own(props.cuts) } : {}),
      ...(props.gate ? { gate: { ...props.gate, ref: own(props.gate.ref) } } : {}),
    };
    spawns.push(kind === "object" ? { uid, kind, ref: uid, objectType: type, ...q, ...(p && Object.keys(p).length ? { props: p } : {}) } : { uid, kind, ref: type, ...q });
  };
  for (const t of cut.things) add(t.kind, t.type, t.x, t.y, t.props);
  const plan = cut.plan.map((s) => ({ ...s, ...frame.point(at + s.x, s.y) }));
  if (borrowed) {
    const near: Vec2[] = [];
    for (const [i, step] of cut.plan.entries()) {
      if (step.do !== "use" && step.do !== "want") continue;
      const s = step.do === "use" ? cut.plan[i - 1]! : step;
      if (near.some((n) => Math.hypot(n.x - s.x, n.y - s.y) < SOURCE_STEP * 0.6)) continue;
      near.push({ x: s.x, y: s.y });
      if (step.do === "use") {
        add("object", "power_source", s.x, s.y, undefined);
        continue;
      }
      const q = frame.point(at + s.x, s.y);
      area.spawns.push({ uid: `${id}_src${near.length}`, kind: "object", ref: `${id}_src${near.length}`, objectType: "power_source", ...q });
    }
  }
  const box = (r: { x: number; y: number; w: number; h: number }) => {
    const a = frame.point(at + r.x, r.y);
    const b = frame.point(at + r.x + r.w, r.y + r.h);
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: round2(Math.abs(a.x - b.x)), h: round2(Math.abs(a.y - b.y)) };
  };
  const mid = side ? 0 : 0.5;
  const site: Site = {
    id, kind: cut.kind, power: cut.e.power, role: cut.e.role, required: cut.e.role !== "bonus",
    rect: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
    entry: frame.point(at + 1.5, mid), goal: frame.point(at + cut.w - 1.5, mid), plan, cells, spawns,
  };
  if (cut.shots.length) site.shots = cut.shots.map((l) => {
    const a = frame.point(at + l.x, l.y);
    const b = frame.point(at + l.x + l.dirX, l.y + l.dirY);
    return { ...l, ...a, dirX: Math.sign(Math.round(b.x - a.x)), dirY: Math.sign(Math.round(b.y - a.y)) };
  });
  if (cut.traps.length) site.traps = cut.traps.map((t) => ({ ...box(t), soft: t.soft }));
  if (cut.duel) site.duel = { ...box(cut.duel), hp: cut.duel.hp };
  (area.sites ??= []).push(site);
  area.spawns.push({ uid: `${id}_rest`, kind: "object", ref: `${id}_rest`, objectType: "checkpoint", ...site.entry! });
  return site;
}

function shiftArea(area: Area, from: { x: number; y: number }, dx: number, dy: number): void {
  const move = (p: Vec2) => {
    if (dx && p.x >= from.x) p.x = round2(p.x + dx);
    if (dy && p.y >= from.y) p.y = round2(p.y + dy);
  };
  for (const s of area.spawns) {
    move(s);
    if (s.props?.path) for (const p of s.props.path) move(p);
  }
  for (const d of area.decor) move(d);
  for (const a of Object.values(area.anchors)) move(a);
  for (const r of area.route) move(r);
  for (const r of area.rooms) move(r.rect);
  for (const e of area.exits) move(e.rect);
  for (const p of area.pads ?? []) move(p);
  for (const s of area.sites ?? []) {
    move(s.rect), move(s.goal), move(s.entry!);
    s.plan.forEach(move);
    s.spawns?.forEach(move);
    s.traps?.forEach(move);
    s.shots?.forEach(move);
    if (s.duel) move(s.duel);
  }
}

export function growArea(area: Area, at: number, cols: number, rowsBelow: number, fill: number): void {
  const w = area.w + cols;
  const h = area.h + rowsBelow;
  const moved = new Map<number, number>();
  const grow = (src: number[], v: (x: number, y: number) => number): number[] => {
    const out = new Array<number>(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sx = x < at ? x : x < at + cols ? -1 : x - cols;
        if (sx < 0) out[y * w + x] = v(x, y);
        else if (y < area.h) out[y * w + x] = src[y * area.w + sx]!;
        else out[y * w + x] = area.view === "side" ? src[(area.h - 1) * area.w + sx]! : v(x, y);
      }
    return out;
  };
  const solid = matFor(area, Tile.Solid);
  for (const s of area.sites ?? []) for (const c of s.cells ?? []) {
    const x = c[0] % area.w;
    moved.set(c[0], Math.floor(c[0] / area.w) * w + (x < at ? x : x + cols));
  }
  const tiles = grow(area.tiles, () => fill);
  const mat = grow(area.mat, () => (fill === Tile.Solid ? solid : 0));
  if (area.floor) area.floor = grow(area.floor, () => 0);
  if (area.phase) area.phase = grow(area.phase, () => 0);
  if (area.stuff) area.stuff = grow(area.stuff, () => 0);
  area.tiles = tiles;
  area.mat = mat;
  for (const s of area.sites ?? []) for (const c of s.cells ?? []) c[0] = moved.get(c[0])!;
  const shift = (i: number): number => Math.floor(i / area.w) * w + (i % area.w) + (i % area.w < at ? 0 : cols);
  if (area.links) area.links = area.links.map((l) => ("from" in l ? { ...l, from: l.from.map(shift), cells: l.cells.map(shift) } : { ...l, cells: l.cells.map(shift) }));
  area.w = w;
  area.h = h;
  if (cols) shiftArea(area, { x: at, y: 0 }, cols, 0);
}

const isArrival = (name: string): boolean => name === "start" || name.startsWith("from:");

export interface Extra {
  piece: Piece;
  id: string;
  gift?: string;
}

export function insertArrival(area: Area, pieces: Piece[], backs: ReadonlySet<string>, ids: string[], extra?: Extra): Site[] {
  return area.view === "side" ? sideArrival(area, pieces, backs, ids, extra) : topArrival(area, pieces, backs, ids, extra);
}

function arrivalOf(area: Area): Vec2 {
  return area.anchors.start ?? Object.entries(area.anchors).find(([k]) => k.startsWith("from:"))![1];
}

function moveArrival(area: Area, was: Vec2, now: Vec2, backs: ReadonlySet<string>, exitAt: (k: number) => { rect: Exit["rect"]; anchor: Vec2 }): void {
  for (const [name, p] of Object.entries(area.anchors)) if (isArrival(name) && Math.abs(p.x - was.x) < 0.6 && Math.abs(p.y - was.y) < 0.6) area.anchors[name] = { ...now };
  area.exits.filter((e) => backs.has(e.toArea)).forEach((e, k) => {
    const at = exitAt(k);
    e.rect = at.rect;
    area.anchors[`to:${e.toArea}`] = at.anchor;
  });
}

export const placeSlab = (area: Area, slab: Slab, frame: Frame, ids: readonly string[]): Site[] =>
  slab.pieces.map(({ piece, at }, k) => piece.place(area, frame, at, ids[k]!));

function sideArrival(area: Area, pieces: Piece[], backs: ReadonlySet<string>, ids: string[], extra?: Extra): Site[] {
  const slab = slabOf(pieces);
  const arrive = { ...arrivalOf(area) };
  const right = arrive.x > area.w / 2;
  const floor = Math.round(arrive.y);
  growArea(area, right ? area.w : 0, slab.w, Math.max(0, floor + slab.down - area.h), Tile.Solid);
  const left = right ? area.w - slab.w : 0;
  const from = right ? Math.floor(arrive.x) : slab.w;
  const to = right ? left : Math.ceil(arrive.x + slab.w);
  for (let x = from; x < to; x++) {
    for (let y = floor - 3; y < floor; y++) if (area.tiles[y * area.w + x] !== Tile.Empty) setCell(area, x, y, Tile.Empty);
    if (area.tiles[floor * area.w + x] !== Tile.Solid) setCell(area, x, floor, Tile.Solid);
  }
  const frame = sideFrame(left, floor, slab.w, right);
  const sites = placeSlab(area, slab, frame, ids);
  const now = frame.point(2, 0);
  const edge = right ? area.w - 1 : 0;
  moveArrival(area, { x: arrive.x + (right ? 0 : slab.w), y: arrive.y }, now, backs, () => ({
    rect: { x: edge, y: floor - 4, w: 1, h: 4 }, anchor: frame.point(1.2, 0),
  }));
  area.route.unshift(now, ...sites.map((s) => ({ ...s.goal })));
  if (extra && !backs.size) sideExtra(area, extra, right, floor);
  return sites;
}

function giveAt(area: Area, extra: Extra, frame: Frame, at: Vec2): void {
  extra.piece.place(area, frame, 0, extra.id);
  if (extra.gift) area.spawns.push({ uid: `${extra.id}_gift`, kind: "pickup", ref: extra.gift, ...at });
}

function sideExtra(area: Area, extra: Extra, right: boolean, floor: number): void {
  const { w, down } = slabOf([extra.piece]);
  growArea(area, right ? area.w : 0, w + 1, Math.max(0, floor + down - area.h), Tile.Solid);
  const frame = sideFrame(right ? area.w - w - 1 : 1, floor, w, !right);
  giveAt(area, extra, frame, frame.point(w - 1.5, 0));
}

function topArrival(area: Area, pieces: Piece[], backs: ReadonlySet<string>, ids: string[], extra?: Extra): Site[] {
  const slab = slabOf(pieces);
  const arrive = { ...arrivalOf(area) };
  const was = area.h;
  const need = Math.max(slab.up, 3) + Math.max(slab.down, 3) + 2;
  if (area.w < need) growArea(area, area.w, need - area.w, 0, Tile.Solid);
  const cx = Math.max(slab.up + 1, Math.min(area.w - slab.down - 2, Math.floor(arrive.x)));
  growArea(area, area.w, 0, slab.w + 1, Tile.Solid);
  const ax = Math.floor(arrive.x);
  for (let y = Math.floor(arrive.y); y < was; y++) for (let x = ax - 1; x <= ax + 1; x++) if (area.tiles[y * area.w + x] !== Tile.Empty) setCell(area, x, y, Tile.Empty);
  for (let x = Math.min(ax, cx) - 1; x <= Math.max(ax, cx) + 1; x++) for (let y = was - 2; y < was; y++) if (area.tiles[y * area.w + x] !== Tile.Empty) setCell(area, x, y, Tile.Empty);
  const frame = topFrame(cx, area.h - 1);
  const sites = placeSlab(area, slab, frame, ids);
  for (let x = cx - 1; x <= cx + 1; x++) setCell(area, x, area.h - 1, backs.size ? Tile.Empty : Tile.Solid);
  const now = frame.point(1.5, 0.5);
  const n = Math.max(1, area.exits.filter((e) => backs.has(e.toArea)).length);
  moveArrival(area, arrive, now, backs, (k) => ({
    rect: { x: cx - 1 + (3 * k) / n, y: area.h - 1, w: 3 / n, h: 1 }, anchor: frame.point(0.8, -0.5 + k),
  }));
  area.route.unshift(now, ...sites.map((s) => ({ ...s.goal })));
  if (extra && !backs.size) topExtra(area, extra, cx);
  return sites;
}

function topExtra(area: Area, extra: Extra, cx: number): void {
  const { w, up, down } = slabOf([extra.piece]);
  if (cx - down < 1 || cx + up > area.w - 1) return;
  const top = area.h - 1;
  growArea(area, area.w, 0, w + 1, Tile.Solid);
  const frame = topDownFrame(cx, top);
  giveAt(area, extra, frame, frame.point(w - 1.5, 0.5));
}

export function insertMid(area: Area, piece: Piece, share: number, id: string): Site | null {
  const slab = slabOf([piece]);
  const at = flatCut(area, share);
  if (!at) return null;
  growArea(area, at.x, slab.w, Math.max(0, at.floor + slab.down - area.h), Tile.Solid);
  const frame = sideFrame(at.x, at.floor, slab.w, false);
  const [site] = placeSlab(area, slab, frame, [id]);
  const i = area.route.findIndex((r) => r.x > at.x);
  area.route.splice(i < 0 ? area.route.length : i, 0, { ...site!.entry! }, { ...site!.goal });
  return site!;
}

const CLEAR = 3;

export function flatCut(area: Area, share: number): { x: number; floor: number } | null {
  const lo = Math.floor(area.w * 0.2);
  const hi = Math.floor(area.w * 0.88);
  const want = area.w * share;
  const busy = new Uint8Array(area.w + 1);
  const mark = (a: number, b: number) => { for (let x = Math.max(0, Math.floor(a)); x <= Math.min(area.w, Math.ceil(b)); x++) busy[x] = 1; };
  for (const s of area.spawns) {
    const half = (s.props?.w ?? 1) / 2 + 1.5;
    mark(s.x - half, s.x + half);
    if (s.props?.path?.length) mark(Math.min(...s.props.path.map((p) => p.x)) - half, Math.max(...s.props.path.map((p) => p.x)) + half);
  }
  for (const r of area.rooms) mark(r.rect.x + 0.5, r.rect.x + r.rect.w - 0.5);
  for (const s of area.sites ?? []) mark(s.rect.x - 1, s.rect.x + s.rect.w + 1);
  for (const e of area.exits) mark(e.rect.x - 3, e.rect.x + e.rect.w + 3);
  for (const a of Object.values(area.anchors)) mark(a.x - 1.5, a.x + 1.5);
  const floorAt = (x: number): number => {
    let y = 0;
    while (y < area.h && area.tiles[y * area.w + x] === Tile.Solid) y++;
    const top = y;
    while (y < area.h && area.tiles[y * area.w + x] === Tile.Empty) y++;
    if (y >= area.h || y - top < 4) return -1;
    for (let z = y; z < area.h; z++) if (area.tiles[z * area.w + x] !== Tile.Solid) return -1;
    return y;
  };
  let best: { x: number; floor: number } | null = null;
  let bd = Infinity;
  for (let x = lo; x < hi; x++) {
    if (busy[x] || Math.abs(x - want) >= bd) continue;
    const f = floorAt(x);
    if (f < 0) continue;
    let ok = true;
    for (let k = -CLEAR; k < CLEAR && ok; k++) if (floorAt(x + k) !== f) ok = false;
    if (ok) (best = { x, floor: f }), (bd = Math.abs(x - want));
  }
  return best;
}
