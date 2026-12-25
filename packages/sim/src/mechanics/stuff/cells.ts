import { STUFF, Stuff, Tile, type SimEvent } from "@gen/spec";
import type { Game } from "../../game";
import { memory } from "../../area";
import { Role, burns, holdsFluid, type StuffField } from "./field";

type What = Extract<SimEvent, { t: "stuff" }>["what"];

export function tell(g: Game, f: StuffField, what: What, i: number, n = 1): void {
  if (f.events >= STUFF.eventsPerStep) return;
  f.events++;
  g.emit({ t: "stuff", what, x: (i % f.w) + 0.5, y: Math.floor(i / f.w) + 0.5, n });
}

export function setTile(g: Game, f: StuffField, i: number, t: number): void {
  if (f.tiles[i] === t) return;
  f.shape = (Math.imul(f.shape, 31) + i * 8 + t) | 0;
  g.grid.set(i % f.w, Math.floor(i / f.w), t);
  const mem = memory(g, f.area.id).tiles;
  if (f.home[i] === t) delete mem[i];
  else mem[i] = t;
}

const DIRS = [1, -1] as const;

export function eachNear(f: StuffField, i: number, fn: (j: number) => void): void {
  const x = i % f.w;
  if (i >= f.w) fn(i - f.w);
  if (x > 0) fn(i - 1);
  if (x < f.w - 1) fn(i + 1);
  if (i + f.w < f.n) fn(i + f.w);
}

export function opened(f: StuffField, i: number): void {
  if (f.side && i >= f.w) {
    const a = i - f.w;
    if (f.kind[a] === Stuff.Prop && f.level[a] === 0) {
      f.level[a] = 1;
      f.timed.add(a);
    }
    if (holdsFluid(f.kind[a]!)) f.pools.add(a);
  }
  const x = i % f.w;
  for (const d of DIRS) {
    if (d > 0 ? x === f.w - 1 : x === 0) continue;
    spill(f, i + d, i);
  }
  if (f.side && i >= f.w) spill(f, i - f.w, i);
  if (!f.side) {
    if (i >= f.w) spill(f, i - f.w, i);
    if (i + f.w < f.n) spill(f, i + f.w, i);
  }
}

function spill(f: StuffField, from: number, to: number): void {
  if (f.kind[from] !== Stuff.Water || f.amount[from]! < 2 || f.tiles[from] === Tile.Water || f.kind[to] !== Stuff.None && f.kind[to] !== Stuff.Ash) return;
  if (f.blocksFlow(to)) return;
  f.kind[to] = Stuff.Water;
  f.amount[to] = 1;
  f.level[to] = 0;
  f.amount[from]!--;
  f.pools.add(from);
  f.pools.add(to);
}

export function clearFluid(f: StuffField, i: number): void {
  const drying = f.kind[i] === Stuff.Water && (f.role[i]! & Role.Flame) !== 0;
  f.kind[i] = f.under[i]!;
  f.under[i] = 0;
  f.level[i] = drying ? STUFF.relight : 0;
  if (drying) f.timed.add(i);
  f.amount[i] = f.kind[i] === Stuff.Water ? STUFF.full : 0;
  f.rev++;
}

export function addFluid(f: StuffField, i: number, kind: number, n: number): number {
  const k = f.kind[i]!;
  if (f.blocksFlow(i) || n <= 0) return 0;
  const flame = (f.role[i]! & Role.Flame) !== 0;
  if (flame && kind === Stuff.Oil) return 0;
  if (kind === Stuff.Water) {
    if (f.tiles[i] === Tile.Water || f.tiles[i] === Tile.Pit) return n;
    if (k === Stuff.Oil || k === Stuff.Ice) return 0;
  } else {
    if (f.tiles[i] === Tile.Pit) return n;
    if (k === Stuff.Ice) return 0;
  }
  if (k === kind) {
    const room = Math.min(n, STUFF.full - f.amount[i]!);
    f.amount[i]! += room;
    f.level[i] = 0;
    if (room) f.pools.add(i);
    f.rev++;
    return room;
  }
  if (burns(k) || k === Stuff.Socket) return 0;
  if (k === Stuff.Water && kind === Stuff.Oil) f.under[i] = Stuff.Water;
  else f.under[i] = k === Stuff.Ash ? 0 : k;
  f.kind[i] = kind;
  f.amount[i] = Math.min(n, STUFF.full);
  f.level[i] = 0;
  f.pools.add(i);
  if (flame) {
    if (f.fire[i]) addSmoke(f, i, STUFF.steam);
    f.drawFire(i);
  }
  f.rev++;
  return Math.min(n, STUFF.full);
}

export function addSmoke(f: StuffField, i: number, n: number): void {
  if (i < 0 || i >= f.n || f.blocksFlow(i) || n <= 0) return;
  if (!f.smoky.has(i) && f.smoky.list.length >= STUFF.maxSmoke) return;
  f.smoke[i] = Math.min(255, f.smoke[i]! + n);
  f.smoky.add(i);
}

export const conducts = (f: StuffField, i: number): boolean => {
  const k = f.kind[i]!;
  return k === Stuff.Metal || k === Stuff.Socket || k === Stuff.Water || f.under[i] === Stuff.Metal || f.under[i] === Stuff.Water;
};

export const isChannel = (f: StuffField, i: number): boolean => (f.role[i]! & Role.Channel) !== 0;
