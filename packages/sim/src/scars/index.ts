import { SCARS, districtAt, scarredArea, type Area, type BuiltWorld, type ScarChange, type Vec2 } from "@gen/spec";
import { memory, spawnFrom } from "../area";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { ACTION_IMPLS, COND_IMPLS, TRIGGER_IMPLS } from "../logic";
import { mechData, registerMechanic } from "../mechanics/systems";
import { OBJECT_IMPLS, restoreObject } from "../objects";
import { onScreen } from "../open/core/safety";
import { forgetBlocks } from "../open/survival/data";
import { openLoad } from "../open/systems";
import { joinTraffic, park } from "../open/vehicles/ai";
import { rejoinSidewalk } from "../open/vehicles/peds";
import { Grid } from "../world/grid";

const ID = "scars";

interface ScarData {
  on: string[];
}

const data = (g: Game): ScarData => mechData(g, ID, () => ({ on: [] }));

const first = new WeakMap<Game, BuiltWorld>();
const builds = new WeakMap<BuiltWorld, Map<string, BuiltWorld>>();

function baseOf(g: Game): BuiltWorld {
  let w = first.get(g);
  if (!w) first.set(g, (w = g.world));
  return w;
}

function worldWith(base: BuiltWorld, on: readonly string[]): BuiltWorld {
  if (!on.length) return base;
  let made = builds.get(base);
  if (!made) builds.set(base, (made = new Map()));
  const key = on.join(",");
  let w = made.get(key);
  if (!w) {
    const last = worldWith(base, on.slice(0, -1));
    const id = on[on.length - 1]!;
    const areas = { ...last.areas };
    for (const [k, a] of Object.entries(base.areas)) if (a.scars?.[id]) areas[k] = scarredArea(a, on.filter((s) => a.scars![s]));
    made.set(key, (w = { ...last, areas }));
  }
  return w;
}

const blocked = (g: Game, e: { mask: number }, x: number, y: number): boolean => {
  const cx = Math.floor(x);
  const cy = Math.floor(g.side ? y - 0.01 : y);
  return g.grid.blocked(cx, cy, e.mask) || (g.side && g.grid.blocked(cx, cy - 1, e.mask));
};

const fits = (g: Game, e: { mask: number; w: number; h: number }, x: number, y: number): boolean => {
  const hw = e.w / 2 - 0.02;
  if (g.side) return !blocked(g, e, x - hw, y) && !blocked(g, e, x + hw, y);
  const hh = e.h / 2 - 0.02;
  return [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].every(([dx, dy]) => !blocked(g, e, x + dx!, y + dy!));
};

function nearest(g: Game, was: Grid, e: { mask: number; w: number; h: number }, from: Vec2): Vec2 | null {
  const { w, h } = g.area;
  const start = Math.floor(g.side ? from.y - 0.01 : from.y) * w + Math.floor(from.x);
  const seen = new Set([start]);
  const queue = [start];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k]!;
    const x = i % w, y = (i - x) / w;
    const at = { x: x + 0.5, y: g.side ? y + 1 : y + 0.5 };
    if (fits(g, e, at.x, at.y) && (!g.side || g.grid.blocked(x, y + 1, e.mask))) return at;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      const n = ny * w + nx;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(n) || was.blocked(nx, ny, e.mask)) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return null;
}

const MOVED = new Set(["player", "enemy", "boss", "npc", "pickup"]);
const MOVED_OPEN = new Set([...MOVED, "vehicle", "ped", "creature"]);

function freeEveryone(g: Game, was: Grid): void {
  const moved = g.area.open ? MOVED_OPEN : MOVED;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || !moved.has(e.kind)) continue;
    const body = e.kind === "npc" || e.kind === "pickup" ? { mask: g.player.mask, w: 0.6, h: 0.6 } : e;
    if (fits(g, body, e.x, e.y)) continue;
    const at = nearest(g, was, body, e);
    if (!at) continue;
    e.x = at.x;
    e.y = at.y;
    e.vx = e.vy = 0;
    e.groundRef = 0;
  }
}

function settleCheckpoint(g: Game, area: Area, was: Grid): void {
  const cp = g.d.checkpoint;
  const P = g.d.pl;
  if (cp.area !== area.id || area !== g.area) return;
  for (const [p, put] of [[{ x: cp.x, y: cp.y }, (v: Vec2) => (g.d.checkpoint = { area: area.id, ...v })], [{ x: P.safeX, y: P.safeY }, (v: Vec2) => ((P.safeX = v.x), (P.safeY = v.y))]] as const) {
    if (fits(g, g.player, p.x, p.y)) continue;
    const at = nearest(g, was, g.player, p);
    if (at) put(at);
  }
}

function changeHere(g: Game, area: Area, change: ScarChange): void {
  const was = g.grid;
  const list = g.d.state.entities as Entity[];
  const cells = new Set(change.tiles.map(([i]) => i));
  g.area = area;
  g.grid = new Grid(area, memory(g, area.id).tiles);
  for (const e of list) if (change.hide.includes(e.uid)) g.remove(e);
  for (const e of list) {
    if (e.kind !== "object" || e.gone) continue;
    if (e.variant === "push_block" && cells.has(e.obj!.cy * area.w + e.obj!.cx)) {
      delete e.obj!.px;
      delete e.obj!.py;
      const mem = memory(g, area.id).objs[e.uid];
      delete mem?.px;
      delete mem?.py;
      e.obj!.slide = 0;
      OBJECT_IMPLS.push_block!.init(g, e);
    }
    restoreObject(g, e);
  }
  for (const m of g.mechanics) if (m.id !== ID) m.load?.(g, true);
  if (area.open) {
    forgetBlocks(g);
    openLoad(g, true);
  }
  freeEveryone(g, was);
  settleCheckpoint(g, area, was);
  if (area.open) return settleStreets(g, change);
  for (const sp of change.spawns) {
    if (memory(g, area.id).gone.includes(sp.uid)) continue;
    const e = spawnFrom(g, sp, false);
    if (e?.kind === "enemy") e.spawnT = Math.max(e.spawnT, SCARS.settleTicks / 60);
  }
  g.d.guideT = -1e9;
  const s = g.d.state;
  s.lighting = change.lighting ?? s.lighting;
  s.weather = change.weather ?? s.weather;
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
}

function settleStreets(g: Game, change: ScarChange): void {
  const { district, peds, traffic } = change.open!;
  const here = (e: Entity) => districtAt(g.area, e.x, e.y) === district && !onScreen(g, e.x, e.y);
  for (const e of g.d.state.entities as Entity[]) {
    if (e.gone || !e.alive) continue;
    if (e.kind === "ped" && peds < 0 && here(e)) g.remove(e);
    else if (e.kind === "ped") rejoinSidewalk(g, e);
    else if (e.kind === "vehicle" && e.ai.c?.m === "traffic") {
      if (traffic < 0 && here(e)) g.remove(e);
      else if (!joinTraffic(g, e)) park(e);
    }
  }
  g.d.guideT = -1e9;
}

function offstageCheckpoint(g: Game, area: Area, before: Area): void {
  const cp = g.d.checkpoint;
  if (cp.area !== area.id || area === g.area) return;
  const i = Math.floor(g.side ? cp.y - 0.01 : cp.y) * area.w + Math.floor(cp.x);
  if (area.tiles[i] === before.tiles[i]) return;
  const at = area.anchors.start ?? Object.entries(area.anchors).find(([k]) => k.startsWith("from:"))?.[1];
  if (at) g.d.checkpoint = { area: area.id, x: at.x, y: at.y };
}

export function scar(g: Game, id: string): void {
  const def = g.spec.scars?.find((s) => s.id === id);
  if (!def) {
    g.warnOnce(`scar:${id}`, `unknown lasting change "${id}" skipped`);
    return;
  }
  const d = data(g);
  if (d.on.includes(id)) return;
  const base = baseOf(g);
  const before = g.world;
  d.on.push(id);
  g.world = worldWith(base, d.on);
  for (const area of Object.values(g.world.areas)) {
    const change = base.areas[area.id]?.scars?.[id];
    if (!change) continue;
    const edits = memory(g, area.id).tiles;
    for (const [i] of change.tiles) delete edits[String(i)];
    if (area.id === g.area.id) changeHere(g, area, change);
    else offstageCheckpoint(g, area, before.areas[area.id]!);
  }
  g.emit({ t: "scar", id, region: def.region, kind: def.kind, text: def.text });
  g.signal("scarred", id, 0);
}

export function unscar(g: Game, keep: ReadonlySet<string>): void {
  if (!g.spec.scars?.length) return;
  const d = data(g);
  const left = d.on.filter((id) => keep.has(id));
  if (left.length === d.on.length) return;
  const base = baseOf(g);
  d.on = left;
  g.world = worldWith(base, left);
}

export const isScarred = (g: Game, id: string): boolean => !!g.spec.scars?.length && data(g).on.includes(id);

registerMechanic({
  id: ID,
  order: 10,
  on: (spec) => !!spec.scars?.length,
  restore(g) {
    const w = worldWith(baseOf(g), data(g).on);
    if (g.world !== w) g.world = w;
  },
  sync(g) {
    const on = data(g).on;
    if (g.d.state.scars?.length === on.length) return;
    g.d.state.scars = on.map((id) => {
      const def = g.spec.scars!.find((s) => s.id === id)!;
      return { id, region: def.region, kind: def.kind };
    });
  },
});

ACTION_IMPLS.scar = (g, a) => scar(g, a.ref);
COND_IMPLS.scarred = (g, c) => (c.op === "not" ? !isScarred(g, c.ref) : isScarred(g, c.ref));
TRIGGER_IMPLS.scarred = {};
