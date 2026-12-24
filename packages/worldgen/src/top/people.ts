import { GEN_PEOPLE_AT, GEN_PEOPLE_SEEN, Tile, slot, type Area, type Decor, type GameSpec, type Spawn } from "@gen/spec";
import { doorCells } from "../check/top";
import { fightPlaces, hostsFights } from "../fight";
import { objectType } from "./push";

export interface PictureSize { h: number; w: number }

export const DECOR_SIZE: Record<string, PictureSize> = {
  structure: { h: 5, w: 5.59 },
  tall: { h: 4, w: 2.13 },
  bush: { h: 1.4, w: 1.84 },
  rock: { h: 1.4, w: 1.87 },
  container: { h: 1.3, w: 1.33 },
  light: { h: 2.6, w: 2.11 },
  small: { h: 1.3, w: 1.04 },
  hanging: { h: 2.5, w: 4.06 },
  sign: { h: 1.5, w: 1.45 },
  furniture: { h: 2.4, w: 1.94 },
  water: { h: 2.4, w: 1.64 },
  wall: { h: 3.2, w: 1.88 },
};

const OBJECT_SIZE: Record<string, PictureSize> = {
  checkpoint: { h: 2, w: 1.7 },
  door: { h: 2, w: 2.25 },
  portal: { h: 2.5, w: 2.5 },
  pylon: { h: 2, w: 1.5 },
  crusher: { h: 2, w: 2.1 },
  ladder: { h: 2, w: 1.4 },
  laser_gate: { h: 2, w: 2.65 },
  altar: { h: 1.5, w: 1.9 },
  torch: { h: 1.5, w: 1.4 },
};
const PLAIN_OBJECT: PictureSize = { h: 1.2, w: 1.5 };

export const PERSON_BODY: PictureSize = { h: 1.6, w: 0.85 };
export const MOST_OF_BODY = 0.5;

export const BESIDE = 8;

const COLS = 8;
const ROWS = 16;
const MOVE_STEPS = 24;
const APART_STEPS = 3;

export interface Picture {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  foot: number;
  over: boolean;
  decor?: Decor;
}

type Drawn = Pick<Area, "decor" | "spawns">;

export const peopleSeen = (spec: GameSpec): boolean => (spec.meta.gen ?? 1) >= GEN_PEOPLE_SEEN;
export const peopleAt = (spec: GameSpec): boolean => (spec.meta.gen ?? 1) >= GEN_PEOPLE_AT;

export function decorCategory(key: string): string {
  const parts = key.split(":");
  if (parts[0] === "landmark") return "structure";
  return parts[0] === "prop" ? parts[2] ?? "small" : "";
}

function box(x: number, foot: number, size: PictureSize, scale: number, hangs = false): Picture {
  const h = size.h * scale, w = size.w * scale;
  return { x0: x - w / 2, x1: x + w / 2, y0: hangs ? foot : foot - h, y1: hangs ? foot + h : foot, foot, over: false };
}

export function decorPicture(d: Decor): Picture {
  const cat = decorCategory(d.key);
  const size = d.key.startsWith("objtype:") ? OBJECT_SIZE[d.key.split(":")[1]!] ?? PLAIN_OBJECT : DECOR_SIZE[cat] ?? DECOR_SIZE.small!;
  return { ...box(d.x, d.y, size, d.scale || 1, cat === "hanging"), over: d.layer === "front", decor: d };
}

export function picturesOf(area: Drawn, spec: GameSpec): Picture[] {
  const out = area.decor.filter((d) => d.layer === "mid" || d.layer === "front").map(decorPicture);
  for (const s of area.spawns) if (s.kind === "object") out.push(box(s.x, s.y, OBJECT_SIZE[objectType(spec, s)] ?? PLAIN_OBJECT, 1));
  return out;
}

const inFront = (p: Picture, y: number) => p.over || p.foot >= y;

function overBody(pictures: readonly Picture[], x: number, y: number): Picture[] {
  const { w, h } = PERSON_BODY;
  return pictures.filter((p) => inFront(p, y) && p.x0 < x + w / 2 && p.x1 > x - w / 2 && p.y0 < y && p.y1 > y - h);
}

export function hiddenShare(pictures: readonly Picture[], x: number, y: number): number {
  const near = overBody(pictures, x, y);
  if (!near.length) return 0;
  let hit = 0;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const px = x + ((c + 0.5) / COLS - 0.5) * PERSON_BODY.w, py = y - ((r + 0.5) / ROWS) * PERSON_BODY.h;
      if (near.some((p) => px >= p.x0 && px <= p.x1 && py >= p.y0 && py <= p.y1)) hit++;
    }
  return hit / (COLS * ROWS);
}

export interface HiddenPerson { spawn: Spawn; share: number; by: string[] }

export function hiddenPeople(area: Area, spec: GameSpec): HiddenPerson[] {
  if (area.view !== "top") return [];
  const people = area.spawns.filter((s) => s.kind === "npc");
  if (!people.length) return [];
  const pictures = picturesOf(area, spec);
  const out: HiddenPerson[] = [];
  for (const spawn of people) {
    const share = hiddenShare(pictures, spawn.x, spawn.y);
    if (share >= MOST_OF_BODY) out.push({ spawn, share, by: overBody(pictures, spawn.x, spawn.y).map((p) => p.decor?.key ?? "object") });
  }
  return out;
}

export function peopleAway(area: Area, spec: GameSpec): { spawn: Spawn; at: string; tiles: number }[] {
  if (area.view !== "top") return [];
  const out: { spawn: Spawn; at: string; tiles: number }[] = [];
  const region = spec.regions.find((r) => r.id === area.regionId);
  const inFight = new Set(region && hostsFights(spec) ? fightPlaces(spec, region).map((p) => p.id) : []);
  for (const spawn of area.spawns) {
    if (spawn.kind !== "npc") continue;
    const at = spec.npcs.find((n) => n.id === spawn.ref)?.at ?? "";
    const p = at && !inFight.has(at) ? area.anchors[at] : undefined;
    if (!p) continue;
    const tiles = Math.sqrt((p.x - spawn.x) * (p.x - spawn.x) + (p.y - spawn.y) * (p.y - spawn.y));
    if (tiles > BESIDE) out.push({ spawn, at, tiles });
  }
  return out;
}

const stays = (d: Decor) => decorCategory(d.key) === "structure" || d.key.startsWith("objtype:");

export function showPeople(area: Area, spec: GameSpec): void {
  if (area.view !== "top") return;
  for (const s of area.spawns) {
    if (s.kind !== "npc") continue;
    const fixed = picturesOf(area, spec).filter((p) => !p.decor || stays(p.decor));
    if (hiddenShare(fixed, s.x, s.y) >= MOST_OF_BODY) {
      const to = seenCell(area, spec, s, fixed);
      if (to) { s.x = to.x; s.y = to.y; }
    }
    clearDressing(area, s, fixed);
  }
}

function clearDressing(area: Area, s: Spawn, fixed: readonly Picture[]): void {
  const cell = (d: Decor) => Math.floor(d.x) === Math.floor(s.x) && Math.floor(d.y) === Math.floor(s.y);
  const gone = new Set<Decor>();
  const loose: Picture[] = [];
  for (const d of area.decor) {
    if ((d.layer !== "mid" && d.layer !== "front") || stays(d)) continue;
    const p = decorPicture(d);
    if (!overBody([p], s.x, s.y).length) continue;
    if (cell(d) || hiddenShare([...fixed, ...loose, p], s.x, s.y) >= MOST_OF_BODY) gone.add(d);
    else loose.push(p);
  }
  if (gone.size) area.decor = area.decor.filter((d) => !gone.has(d));
}

function seenCell(area: Area, spec: GameSpec, s: Spawn, fixed: readonly Picture[]): { x: number; y: number } | undefined {
  const { w, h } = area;
  const shut = new Set<number>();
  const taken = new Set<number>();
  for (const o of area.spawns) {
    if (o === s) continue;
    if (objectType(spec, o) === "door" || o.props?.gate) for (const [x, y] of doorCells(o)) shut.add(y * w + x);
    taken.add(Math.floor(o.y) * w + Math.floor(o.x));
  }
  for (const e of area.exits) for (let y = e.rect.y; y < e.rect.y + e.rect.h; y++) for (let x = e.rect.x; x < e.rect.x + e.rect.w; x++) shut.add(y * w + x);
  for (const [name, a] of Object.entries(area.anchors)) if (/^(start$|from:|to:)/.test(name)) taken.add(Math.floor(a.y) * w + Math.floor(a.x));
  const useful = area.spawns.filter((o) => o !== s && (o.kind === "npc" || o.kind === "object"));
  const apart = (x: number, y: number) => useful.every((o) => Math.max(Math.abs(Math.floor(o.x) - x), Math.abs(Math.floor(o.y) - y)) > 1);
  const start = Math.floor(s.y) * w + Math.floor(s.x);
  const steps = new Map<number, number>([[start, 0]]);
  const queue = [start];
  let close: { x: number; y: number; n: number } | undefined;
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i]!, x = k % w, y = (k - x) / w, n = steps.get(k)!;
    if (!taken.has(k) && hiddenShare(fixed, x + 0.5, y + 0.5) < MOST_OF_BODY) {
      if (apart(x, y)) return { x: x + 0.5, y: y + 0.5 };
      close ??= { x: x + 0.5, y: y + 0.5, n };
    }
    if (close && n > close.n + APART_STEPS) break;
    if (n >= MOVE_STEPS) continue;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy, m = ny * w + nx;
      if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1 || steps.has(m) || shut.has(m) || area.tiles[m] !== Tile.Empty) continue;
      steps.set(m, n + 1);
      queue.push(m);
    }
  }
  return close && { x: close.x, y: close.y };
}

export const landmarkPicture = (id: string, x: number, y: number, scale: number): Picture =>
  decorPicture({ key: slot.landmark(id), x, y, layer: "mid", scale, flip: false });
