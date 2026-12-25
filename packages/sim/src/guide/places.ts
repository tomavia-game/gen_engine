import { SIM_ALTAR_AGAIN, SIM_GUIDE_REACH, SIM_PLATE_BLOCK, Tile, districtAt, placeInSentence, type Exit, type ObjectiveTarget, type Spawn, type Vec2 } from "@gen/spec";
import type { Entity } from "../entity";
import type { Game } from "../game";
import { gateOpen, type GateSpec } from "../logic/gates";
import { altarAskedFor, deliveryWanted } from "../logic/quests";
import { blockHolds, blockReaches, pickupPull } from "../objects";
import type { Knowledge, Placement } from "./knowledge";
import { shutOff } from "./open";
import { canGet } from "./reach";
import { besides, walked } from "./walk";
import { definite, fromPlace, inPlace, snappedCompass } from "./words";

export class Ctx {
  readonly live = new Map<string, Entity>();
  readonly area: string;
  readonly px: number;
  readonly py: number;

  constructor(readonly g: Game, readonly k: Knowledge) {
    this.area = g.area.id;
    this.px = g.player.x;
    this.py = g.side ? g.player.y - 0.5 : g.player.y;
    for (const e of g.d.state.entities as Entity[]) if (e.uid && !e.gone) this.live.set(e.uid, e);
  }

  get region(): string {
    return this.regionAt(this.area, { x: this.px, y: this.py });
  }

  inv(item: string): number {
    return this.g.d.state.player.inventory[item] ?? 0;
  }

  regionName(region: string): string {
    return this.k.regionName(region);
  }

  regionAt(area: string, at?: Vec2): string {
    const a = this.g.world.areas[area];
    if (a?.open && at) return districtAt(a, at.x, at.y);
    return this.k.regionOf(area);
  }

  regionOfPlacement(p: Placement): string {
    return this.regionAt(p.area, p.spawn);
  }

  where(area: string, at?: Vec2): string {
    const a = this.g.world.areas[area];
    if (a?.parent && this.g.spec.open) {
      const host = this.g.world.areas[a.parent];
      const poi = host?.open?.pois.find((p) => p.interior === area);
      if (host && poi) return `${inPlace(poi.name)} ${inPlace(this.k.regionName(districtAt(host, poi.x, poi.y)))}`;
    }
    return inPlace(this.k.regionName(this.regionAt(area, at)));
  }

  private memObj(area: string, uid: string): Record<string, unknown> | undefined {
    return this.g.d.areas[area]?.objs[uid];
  }
  private memGone(area: string, uid: string): boolean {
    return !!this.g.d.areas[area]?.gone.includes(uid);
  }

  entity(p: Placement): Entity | undefined {
    if (p.area !== this.area) return undefined;
    const e = this.live.get(p.spawn.uid);
    return e && !e.gone ? e : undefined;
  }

  alive(p: Placement): boolean {
    const s = p.spawn;
    const streamed = !!this.g.world.areas[p.area]?.open;
    if (p.area === this.area && (!streamed || this.live.has(s.uid))) {
      const e = this.live.get(s.uid);
      if (!e) {
        return !!s.dormant && !this.memGone(p.area, s.uid) && (s.kind === "enemy" || s.kind === "boss");
      }
      if (!e.alive || e.gone) return false;
      if (s.kind === "boss") return !this.g.d.bossesDown.includes(s.ref);
      if (e.kind === "object") {
        const o = e.obj!;
        if (o.hidden) return false;
        return objectUsable(p.type, o) || this.takesMore(p) || (p.type === "altar" && altarAskedFor(this.g, s.ref));
      }
      return true;
    }
    if (this.memGone(p.area, s.uid)) return false;
    if (s.kind === "boss") return !this.g.d.bossesDown.includes(s.ref);
    if (s.kind === "object") {
      const o = this.memObj(p.area, s.uid) ?? {};
      const hidden = (s.props?.hidden ?? this.k.objects.get(s.ref)?.hidden ?? false) && !o.revealed;
      if (hidden || o.broken) return false;
      return (p.type === "altar" && altarAskedFor(this.g, s.ref)) || objectUsable(p.type, { ...o, flag: s.props?.flag ?? this.k.objects.get(s.ref)?.flag ?? "" }) || this.takesMore(p);
    }
    return true;
  }

  private takesMore(p: Placement): boolean {
    return p.type === "altar" && (this.g.spec.meta.sim ?? 1) >= SIM_ALTAR_AGAIN && deliveryWanted(this.g, p.spawn.ref, false);
  }

  pos(p: Placement): Vec2 {
    const e = this.entity(p);
    if (e) return { x: e.x, y: this.g.side ? e.y - e.h / 2 : e.y };
    return { x: p.spawn.x, y: this.g.side ? p.spawn.y - 0.5 : p.spawn.y };
  }

  distance(p: Placement): number {
    if (p.area === this.area) {
      const q = this.pos(p);
      return Math.hypot(q.x - this.px, q.y - this.py);
    }
    const r = this.route(this.area, p.area);
    return r ? 1000 * r.length : 1e6;
  }

  nearest(list: readonly Placement[]): Placement | undefined {
    let best: Placement | undefined;
    let bd = Infinity;
    for (const p of list) {
      const d = this.distance(p);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  canGet(area: string, at: Vec2, type: string, later = false): boolean {
    if ((this.g.spec.meta.sim ?? 1) < SIM_GUIDE_REACH) return true;
    if (this.g.spec.open) {
      if (later) return true;
      if (area !== this.area || !this.g.area.open) return !shutOff(this.g, { area: this.area, x: this.px, y: this.py }, { area, ...at });
      return besides(this.g, walked(this.g), at.x, at.y, type === "chest" || type === "breakable" ? 1.5 : pickupPull(this.g));
    }
    let from: Vec2 = { x: this.px, y: this.py };
    if (area !== this.area) {
      const r = this.route(this.area, area, true) ?? this.route(this.area, area);
      if (!r) return true;
      from = this.arrival(area, r[r.length - 1]);
    }
    return canGet(this.g, area, this.k.doorGrid(area, this.g.side).cells, from, at, type === "chest" || type === "breakable" ? type : "pickup", later);
  }

  get plateRule(): boolean {
    return (this.g.spec.meta.sim ?? 1) >= SIM_PLATE_BLOCK;
  }

  blockFor(plate: Placement): Placement | undefined {
    const blocks = (this.k.pushBlocks.get(plate.area) ?? []).filter((b) => this.alive(b));
    const at = this.pos(plate);
    const far = (b: Placement) => Math.hypot(this.pos(b).x - at.x, this.pos(b).y - at.y);
    const live = this.entity(plate);
    const others = live ? [...this.live.values()].filter((e) => e !== live && e.variant === "pressure_plate") : [];
    return blocks.sort((a, b) => far(a) - far(b)).find((b) => {
      const e = this.entity(b);
      if (!live || !e) return true;
      return !others.some((o) => Math.floor(o.x) === e.obj!.cx && Math.floor(o.y) === e.obj!.cy) && blockReaches(this.g, e, live);
    });
  }

  loose(flag: string): boolean {
    if (!this.plateRule || !this.g.d.state.flags[flag]) return false;
    const hit = this.looseFlags.get(flag);
    if (hit !== undefined) return hit;
    const down = (this.k.flagSpots.get(flag) ?? []).filter((p) => p.type === "pressure_plate" && this.entity(p)?.obj?.on);
    const out = !down.some((p) => blockHolds(this.g, this.entity(p)!)) && down.some((p) => this.blockFor(p));
    this.looseFlags.set(flag, out);
    return out;
  }
  private looseFlags = new Map<string, boolean>();

  gateOpen(gate: GateSpec, e?: Entity): boolean {
    return gateOpen(this.g, gate, e) && !(gate.kind === "flag" && this.loose(gate.ref));
  }

  exitOpen(area: string, ex: Exit): boolean {
    if (!ex.gate) return true;
    if (this.g.d.areas[area]?.objs[`exit:${ex.id}`]?.unlocked) return true;
    if (ex.gate.kind === "clear") return true;
    return this.gateOpen(ex.gate as GateSpec);
  }

  route(from: string, to: string, openOnly = false): Exit[] | null {
    if (from === to) return [];
    const key = `${from}>${to}>${openOnly ? 1 : 0}`;
    const hit = this.routes.get(key);
    if (hit !== undefined) return hit;
    const areas = this.g.world.areas;
    const prev = new Map<string, { area: string; exit: Exit }>();
    const queue = [from];
    const seen = new Set([from]);
    let out: Exit[] | null = null;
    while (queue.length && !out) {
      const a = queue.shift()!;
      for (const e of areas[a]?.exits ?? []) {
        if (seen.has(e.toArea) || !areas[e.toArea]) continue;
        if (openOnly && !this.exitOpen(a, e)) continue;
        seen.add(e.toArea);
        prev.set(e.toArea, { area: a, exit: e });
        if (e.toArea === to) {
          out = [];
          for (let x = to; x !== from; x = prev.get(x)!.area) out.push(prev.get(x)!.exit);
          out.reverse();
          break;
        }
        queue.push(e.toArea);
      }
    }
    this.routes.set(key, out);
    return out;
  }
  private routes = new Map<string, Exit[] | null>();

  exitDirections(area: string, ex: Exit): string {
    const a = this.g.world.areas[area]!;
    if (ex.name) return `Go through ${definite(ex.name)} ${inPlace(this.k.regionName(a.regionId))}.`;
    const cx = ex.rect.x + ex.rect.w / 2;
    const cy = ex.rect.y + ex.rect.h / 2;
    const nx = (cx - a.w / 2) / Math.max(1, a.w / 2);
    const ny = (cy - a.h / 2) / Math.max(1, a.h / 2);
    const from = this.k.regionName(a.regionId);
    if (this.g.side) {
      const v = ny < -0.4 ? "top" : ny > 0.4 ? "bottom" : "";
      const h = nx < -0.4 ? "left" : nx > 0.4 ? "right" : "";
      if (v && h) return `Take the exit at the ${v} ${h} of ${placeInSentence(from)}.`;
      if (v) return `Take the exit at the ${v} of ${placeInSentence(from)}.`;
      return `Take the exit at the ${h || (nx < 0 ? "left" : "right")} end of ${placeInSentence(from)}.`;
    }
    return `Take the ${snappedCompass(nx, ny)} exit ${fromPlace(from)}.`;
  }

  exitTarget(ex: Exit, towardRegion: string): ObjectiveTarget {
    return { area: this.area, x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, label: `the way to ${placeInSentence(this.k.regionName(towardRegion))}` };
  }

  arrival(area: string, ex?: Exit): Vec2 {
    const a = this.g.world.areas[area]!;
    const p = (ex && a.anchors[ex.toAnchor]) ?? a.anchors.start ?? Object.values(a.anchors)[0] ?? { x: a.w / 2, y: a.h / 2 };
    return { x: p.x, y: this.g.side ? p.y - 0.5 : p.y };
  }

  doorState(p: Placement): GateSpec | "shut" | null {
    let o: Record<string, unknown>;
    let ent: Entity | undefined;
    if (p.area === this.area) {
      ent = this.live.get(p.spawn.uid);
      if (!ent) return null;
      o = ent.obj!;
      const flag = (o.gate as GateSpec | null | undefined)?.kind === "flag" ? (o.gate as GateSpec) : null;
      if (o.open && !(flag && !o.forced && !o.unlocked && this.loose(flag.ref))) return null;
    } else o = this.memObj(p.area, p.spawn.uid) ?? {};
    if (o.forced === "open" || o.unlocked) return null;
    if (o.forced === "close") return "shut";
    const gate = (ent?.obj?.gate as GateSpec | null | undefined) ?? this.k.gateOf(p.spawn);
    if (!gate || gate.kind === "clear") return null;
    return this.gateOpen(gate, ent) ? null : gate;
  }

  doorBetween(area: string, from: Vec2, to: Vec2): { reach: boolean; door: Placement | null; gate: GateSpec | null } {
    if (this.g.world.areas[area]?.open) return { reach: true, door: null, gate: null };
    const grid = this.k.doorGrid(area, this.g.side);
    const a = this.g.world.areas[area]!;
    const W = a.w;
    const N = W * a.h;
    const swim = this.g.has("swim");
    const states: (GateSpec | "shut" | null)[] = grid.doors.map((d) => this.doorState(d));
    const free = (c: number) => {
      const t = a.tiles[c]!;
      return t !== Tile.Solid && t !== Tile.Low && (t !== Tile.Water || swim || this.g.side);
    };
    const s = nearFree(a.w, a.h, from, free);
    const t = nearFree(a.w, a.h, to, free);
    if (s < 0 || t < 0) return { reach: true, door: null, gate: null };
    const buf = scratch(N);
    const dist = buf.dist;
    const first = buf.first;
    dist.fill(0x7fff, 0, N);
    let cur = buf.qa;
    let next = buf.qb;
    let nc = 0;
    let nn = 0;
    dist[s] = 0;
    first[s] = -1;
    cur[nc++] = s;
    for (let level = 0; level <= 3 && nc > 0; level++) {
      for (let qi = 0; qi < nc; qi++) {
        const c = cur[qi]!;
        if (dist[c] !== level) continue;
        if (c === t) {
          const di = first[c]!;
          if (di < 0) return { reach: true, door: null, gate: null };
          return { reach: true, door: grid.doors[di]!, gate: states[di] === "shut" ? null : (states[di] as GateSpec) };
        }
        const x = c % W;
        const cd = grid.cells[c]! - 1;
        for (let k = 0; k < 4; k++) {
          const n = k === 0 ? (x > 0 ? c - 1 : -1) : k === 1 ? (x < W - 1 ? c + 1 : -1) : k === 2 ? c - W : c + W;
          if (n < 0 || n >= N || dist[n]! <= level) continue;
          const nd = grid.cells[n]! - 1;
          let cost = 0;
          if (nd >= 0) {
            const st = states[nd];
            if (st === "shut") continue;
            if (st && nd !== cd) cost = 1;
          } else if (!free(n)) continue;
          if (cost === 0) {
            if (dist[n]! <= level) continue;
            dist[n] = level;
            first[n] = first[c]!;
            cur[nc++] = n;
          } else if (dist[n]! > level + 1) {
            dist[n] = level + 1;
            first[n] = first[c]! >= 0 ? first[c]! : nd;
            next[nn++] = n;
          }
        }
      }
      const tmp = cur;
      cur = next;
      next = tmp;
      nc = nn;
      nn = 0;
    }
    return { reach: false, door: null, gate: null };
  }
}

function objectUsable(type: string, o: Record<string, unknown>): boolean {
  switch (type) {
    case "chest":
      return !o.opened;
    case "altar":
      return !o.used;
    case "breakable":
      return !o.broken;
    case "torch":
      return o.lit === undefined ? !!o.flag : !o.lit;
    default:
      return true;
  }
}

function nearFree(w: number, h: number, p: Vec2, free: (c: number) => boolean): number {
  const x0 = Math.floor(p.x);
  const y0 = Math.floor(p.y);
  for (let r = 0; r <= 2; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = x0 + dx;
        const y = y0 + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        if (free(y * w + x)) return y * w + x;
      }
    }
  }
  return -1;
}

let buffers: { n: number; dist: Int16Array; first: Int16Array; qa: Int32Array; qb: Int32Array } | null = null;
function scratch(n: number) {
  if (!buffers || buffers.n < n) {
    buffers = { n, dist: new Int16Array(n), first: new Int16Array(n), qa: new Int32Array(n * 4), qb: new Int32Array(n * 4) };
  }
  return buffers;
}

export function doorCells(s: Spawn, side: boolean, w: number, h: number): number[] {
  const dw = s.props?.w ?? 1;
  const dh = s.props?.h ?? (side ? 3 : 1);
  const x0 = Math.floor(s.x - dw / 2 + 0.01);
  const x1 = Math.floor(s.x + dw / 2 - 0.01);
  const y0 = Math.floor((side ? s.y - dh : s.y - dh / 2) + 0.01);
  const y1 = Math.floor((side ? s.y : s.y + dh / 2) - 0.01);
  const out: number[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < w && y < h) out.push(y * w + x);
  return out;
}

export function doorPhrase(k: Knowledge, p: Placement): string {
  const def = k.objects.get(p.spawn.ref);
  return def?.name ? definite(def.name) : "a locked door";
}

export function districtSpot(g: Game, region: string, px: number, py: number): { area: string; x: number; y: number } | null {
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    const o = a.open;
    const di = o ? o.districts.findIndex((d) => d.regionId === region) : -1;
    if (!o || di < 0) continue;
    const d = o.districts[di]!;
    const here = g.area.id === id;
    const fx = here ? px : d.center.x;
    const fy = here ? py : d.center.y;
    const cell = o.districtCell;
    const cols = Math.ceil(a.w / cell);
    let best = -1;
    let bd = Infinity;
    for (let i = 0; i < o.districtMap.length; i++) {
      if (o.districtMap[i] !== di) continue;
      const x = (i % cols) * cell + cell / 2;
      const y = Math.floor(i / cols) * cell + cell / 2;
      if (a.tiles[Math.floor(y) * a.w + Math.floor(x)] === Tile.Solid) continue;
      const dd = (x - fx) ** 2 + (y - fy) ** 2;
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }
    if (best < 0) return { area: id, x: d.center.x, y: d.center.y };
    return { area: id, x: (best % cols) * cell + cell / 2, y: Math.floor(best / cols) * cell + cell / 2 };
  }
  return null;
}
