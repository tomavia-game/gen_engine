import {
  FALL_WORDS, TELEMETRY_ACTIONS, TELEMETRY_LIMITS, telemetryKindOf,
  type GameSpec, type TelemetryBatch, type TelemetryEvent, type TelemetryGrid, type TelemetryKind, type TelemetryPath,
} from "@gen/spec";
import { gridShape, type GridShape } from "../record/grid";
import { dict, getOwn } from "./util";

export interface ClosedSet {
  stages: Record<string, string[]>;
  main: string[];
  missions: Record<string, "story" | "side" | "activity" | "finale">;
  areas: string[];
  bosses: string[];
  causes: string[];
  areaSizes: Record<string, { w: number; h: number }>;
  kind: TelemetryKind;
  difficulty: "relaxed" | "standard" | "tough";
  vehicles?: string[];
  weapons?: string[];
}

declare const sanitized: unique symbol;
export type SanitizedBatch = Omit<TelemetryBatch, "build"> & { readonly [sanitized]: true };

export function allowedGridShape(w: number, h: number): GridShape {
  return gridShape(w, h);
}

const safeKey = (id: string) => id !== "__proto__";

export function closedSetFromSpec(
  spec: GameSpec, areaIds: readonly string[], areaSizes?: Readonly<Record<string, { w: number; h: number }>>,
): ClosedSet {
  const stages: ClosedSet["stages"] = dict();
  const main: string[] = [];
  const missions: ClosedSet["missions"] = dict();
  for (const q of spec.quests) {
    if (!safeKey(q.id)) continue;
    stages[q.id] = q.stages.map((s) => s.objective.type);
    if (q.main) main.push(q.id);
    if (q.mission) missions[q.id] = q.mission.kind ?? "story";
  }
  const areas = new Set(areaIds.filter(safeKey));
  if (spec.open) for (const r of spec.regions) if (safeKey(r.id)) areas.add(r.id);
  const sizes: ClosedSet["areaSizes"] = dict();
  for (const a of [...areas].sort()) {
    const z = getOwn(areaSizes, a);
    if (z && Number.isFinite(z.w) && Number.isFinite(z.h) && z.w >= 1 && z.h >= 1) sizes[a] = { w: Math.floor(z.w), h: Math.floor(z.h) };
  }
  const bosses = spec.bosses.map((b) => b.id).filter(safeKey);
  const vehicles = (spec.vehicles ?? []).map((v) => v.id).filter(safeKey);
  const causes = new Set<string>([
    ...spec.enemies.map((e) => e.id), ...bosses, ...vehicles, ...(spec.creatures ?? []).map((c) => c.id),
    ...(spec.peds ?? []).map((p) => p.id), ...spec.objects.map((o) => o.id),
  ].filter(safeKey));
  return {
    stages, main: main.sort(), missions, areas: [...areas].sort(), bosses: [...bosses].sort(),
    causes: [...causes].sort(), areaSizes: sizes, kind: telemetryKindOf(spec), difficulty: spec.meta.difficulty ?? "standard",
    vehicles: vehicles.sort(), weapons: spec.weapons.map((w) => w.id).filter(safeKey).sort(),
  };
}

export const BATCH_CAPS = {
  stage: 40,
  stage_done: 40,
  quest_done: 10,
  mission: 20,
  fall: 20,
  stuck: 12,
  again: 30,
  boss: 12,
  help: 20,
  quitPairs: 10,
  restart: 6,
  fault: 12,
  ui: 40,
  cam: 20,
} as const;

export const TILE_MARGIN = 8;

const L = TELEMETRY_LIMITS;
const clamp = (x: number, max: number) => (x > max ? max : x < 0 ? 0 : x);
const own = (r: object, k: string) => Object.prototype.hasOwnProperty.call(r, k);
const FALL = new Set<string>(FALL_WORDS);
const ACTIONS = new Set<string>(TELEMETRY_ACTIONS);
const MAX_PRESSES = 5_000;
const DAY_SECONDS = 86_400;

interface Lookup {
  c: ClosedSet;
  sizes: Record<string, { w: number; h: number }>;
  main: Set<string>;
  areas: Set<string>;
  bosses: Set<string>;
  causes: Set<string>;
  vehicles: Set<string>;
  weapons: Set<string>;
}

const lookups = new WeakMap<ClosedSet, Lookup>();
function lookup(c: ClosedSet): Lookup {
  let l = lookups.get(c);
  if (!l) {
    l = {
      c, sizes: c.areaSizes ?? dict(), main: new Set(c.main), areas: new Set(c.areas), bosses: new Set(c.bosses), causes: new Set(c.causes),
      vehicles: new Set(c.vehicles), weapons: new Set(c.weapons),
    };
    lookups.set(c, l);
  }
  return l;
}

function kindAt(l: Lookup, q: string | undefined, i: number | undefined): string | null {
  if (q === undefined || i === undefined || !own(l.c.stages, q)) return null;
  return l.c.stages[q]![i] ?? null;
}

function inside(x: number, size: number): number | null {
  if (x < -TILE_MARGIN || x > size - 1 + TILE_MARGIN) return null;
  return clamp(x, size - 1);
}

function pointIn(l: Lookup, a: string, x: number, y: number): { x: number; y: number } | null {
  const z = getOwn(l.sizes, a);
  if (!z) return null;
  const cx = inside(x, z.w);
  const cy = inside(y, z.h);
  return cx === null || cy === null ? null : { x: cx, y: cy };
}

function at<T extends { q?: string; i?: number; k?: string }>(l: Lookup, ev: T): T {
  const { q, i, k: _k, ...rest } = ev;
  const k = kindAt(l, q, i);
  return (k === null ? rest : { ...rest, q, i, k }) as T;
}

function optArea<T extends { a?: string }>(l: Lookup, ev: T): T {
  if (ev.a === undefined || l.areas.has(ev.a)) return ev;
  const { a: _a, ...rest } = ev;
  return rest as T;
}

function optBoss<T extends { boss?: string }>(l: Lookup, ev: T): T {
  if (ev.boss === undefined || l.bosses.has(ev.boss)) return ev;
  const { boss: _b, ...rest } = ev;
  return rest as T;
}

function guideOf(l: Lookup, ev: Extract<TelemetryEvent, { e: "stuck" }>): { gx?: number; gy?: number; ga?: string; gout?: true } {
  if (ev.gx === undefined || ev.gy === undefined || (ev.ga !== undefined && !l.areas.has(ev.ga))) return {};
  const area = ev.ga ?? ev.a;
  const ga = ev.ga !== undefined ? { ga: ev.ga } : {};
  const g = pointIn(l, area, ev.gx, ev.gy);
  if (g) return { gx: g.x, gy: g.y, ...ga };
  const z = getOwn(l.sizes, area);
  return z ? { gx: clamp(ev.gx, z.w - 1), gy: clamp(ev.gy, z.h - 1), ...ga, gout: true } : {};
}

function walked(l: Lookup, paths: readonly TelemetryPath[]): TelemetryPath[] {
  const byArea = new Map<string, number[]>();
  for (const { a, p } of paths) {
    if (!l.areas.has(a) || (!byArea.has(a) && byArea.size >= L.pathAreas)) continue;
    const kept = byArea.get(a) ?? [];
    for (let j = 0; j + 2 < p.length && kept.length < L.pathPoints * 3; j += 3) {
      const at = pointIn(l, a, p[j + 1]!, p[j + 2]!);
      const t = clamp(p[j]!, DAY_SECONDS);
      if (at && t >= (kept[kept.length - 3] ?? 0)) kept.push(t, at.x, at.y);
    }
    if (kept.length) byArea.set(a, kept);
  }
  return [...byArea].map(([a, p]) => ({ a, p }));
}

function tally(
  from: Record<string, number> | undefined, keyOf: (key: string) => string | null, max: number,
): Record<string, number> | undefined {
  const out = dict<number>();
  for (const id of Object.keys(from ?? {}).sort()) {
    const key = keyOf(id);
    if (key !== null) out[key] = clamp((out[key] ?? 0) + from![id]!, max);
  }
  return Object.keys(out).length ? out : undefined;
}

const stageS = (x: number) => clamp(x, L.maxStageSeconds);
const sessionS = (x: number) => clamp(x, L.maxSessionSeconds);
const counter = (x: number) => clamp(x, L.maxCounter);

function event(l: Lookup, ev: TelemetryEvent): TelemetryEvent | null {
  const c = l.c;
  switch (ev.e) {
    case "begin":
      return ev;
    case "stage": {
      const k = kindAt(l, ev.q, ev.i);
      if (k === null) return null;
      return { e: "stage", t: ev.t, q: ev.q, i: ev.i, k, n: counter(ev.n), ...(l.main.has(ev.q) ? { main: true } : {}) };
    }
    case "stage_done": {
      const k = kindAt(l, ev.q, ev.i);
      if (k === null) return null;
      const dt = stageS(ev.dt);
      return {
        e: "stage_done", t: ev.t, q: ev.q, i: ev.i, k, dt, falls: counter(ev.falls), n: counter(ev.n),
        ...(ev.read !== undefined ? { read: clamp(ev.read, dt) } : {}),
      };
    }
    case "quest_done":
      if (!own(c.stages, ev.q)) return null;
      return { e: "quest_done", t: ev.t, q: ev.q, dt: stageS(ev.dt), ...(l.main.has(ev.q) ? { main: true } : {}) };
    case "mission": {
      if (!own(c.stages, ev.q)) return null;
      const mk = own(c.missions, ev.q) ? c.missions[ev.q] : undefined;
      if (ev.i !== undefined && kindAt(l, ev.q, ev.i) === null) return null;
      return { e: "mission", t: ev.t, q: ev.q, ...(ev.i !== undefined ? { i: ev.i } : {}), s: ev.s, ...(mk ? { mk } : {}) };
    }
    case "fall": {
      if (!l.areas.has(ev.a)) return null;
      const p = pointIn(l, ev.a, ev.x, ev.y);
      if (!p) return null;
      const by = FALL.has(ev.by) || l.causes.has(ev.by) ? ev.by : "unknown";
      return optBoss(l, at(l, { ...ev, ...p, by }));
    }
    case "stuck": {
      if (!l.areas.has(ev.a)) return null;
      const p = pointIn(l, ev.a, ev.x, ev.y);
      if (!p) return null;
      const { gx: _gx, gy: _gy, p: pressed, ga: _ga, gout: _gout, ...rest } = ev;
      const acts = [...new Set(pressed?.filter((a) => ACTIONS.has(a)))];
      return at(l, { ...rest, ...p, ...guideOf(l, ev), ...(acts.length ? { p: acts } : {}), dt: stageS(ev.dt) });
    }
    case "again": {
      const ok = ev.what === "area" ? l.areas.has(ev.id) : ev.what === "boss" ? l.bosses.has(ev.id) : own(c.missions, ev.id);
      return ok ? { ...ev, n: counter(ev.n) } : null;
    }
    case "boss":
      if (!l.bosses.has(ev.ref)) return null;
      return { ...ev, n: counter(ev.n), dt: stageS(ev.dt) };
    case "help":
      return optArea(l, at(l, ev));
    case "quit": {
      const { x, y, ...rest } = ev;
      const p = x !== undefined && y !== undefined && ev.a !== undefined && l.areas.has(ev.a) ? pointIn(l, ev.a, x, y) : null;
      return optBoss(l, optArea(l, at(l, { ...rest, ...(p ?? {}), played: sessionS(ev.played) })));
    }
    case "resume":
      return optBoss(l, optArea(l, at(l, ev.played === undefined ? ev : { ...ev, played: sessionS(ev.played) })));
    case "restart":
      return at(l, ev);
    case "end":
      return { ...ev, played: sessionS(ev.played), falls: counter(ev.falls) };
    case "fault":
      return optArea(l, at(l, ev));
    case "ui":
      return at(l, ev.dt === undefined ? ev : { ...ev, dt: stageS(ev.dt) });
    case "cam":
      return ev;
  }
}

export function sanitizeBatch(batch: TelemetryBatch, closed: ClosedSet): { batch: SanitizedBatch; dropped: number } {
  const l = lookup(closed);
  const clean: TelemetryEvent[] = [];
  let dropped = 0;
  for (const e of batch.ev) {
    const x = event(l, e);
    if (x) clean.push(x);
    else dropped++;
  }
  const kept = capEvents(clean, batch.seq);
  dropped += clean.length - kept.length;
  const {
    build: _build, grid, acts, rebound, fps, auto, cam,
    probe, scr, load, lost, hid, idle, menu, path, veh, wpn, dmg,
    ...head
  } = batch;
  const out: TelemetryBatch = {
    ...head,
    kind: closed.kind,
    diff: closed.difficulty,
    ...(cam ? { cam } : {}),
    ...(auto ? { auto: true as const } : {}),
    ...(probe ? { probe: true as const } : {}),
    ...(scr ? { scr } : {}),
    ...(load ? { load } : {}),
    played: stageS(batch.played),
    wall: stageS(batch.wall),
    ev: kept,
  };
  const grids: TelemetryGrid[] = [];
  const gridAreas = new Set<string>();
  for (const g of grid ?? []) {
    const z = l.areas.has(g.a) ? getOwn(l.sizes, g.a) : undefined;
    if (!z || gridAreas.has(g.a)) continue;
    const want = gridShape(z.w, z.h);
    if (g.cs !== want.cs || g.w !== want.w || g.h !== want.h) continue;
    const cells = want.w * want.h;
    const c: number[] = [];
    for (let j = 0; j + 1 < g.c.length; j += 2) {
      const idx = g.c[j]!;
      if (idx >= cells) continue;
      c.push(idx, clamp(g.c[j + 1]!, L.maxStageSeconds));
    }
    gridAreas.add(g.a);
    if (c.length) grids.push({ a: g.a, cs: want.cs, w: want.w, h: want.h, c });
  }
  if (grids.length) out.grid = grids;
  if (acts) {
    const kept: Record<string, number> = {};
    for (const a of Object.keys(acts).sort()) if (ACTIONS.has(a)) kept[a] = clamp(acts[a]!, MAX_PRESSES);
    if (Object.keys(kept).length) out.acts = kept;
  }
  if (rebound) {
    const kept = [...new Set(rebound.filter((a) => ACTIONS.has(a)))].sort();
    if (kept.length) out.rebound = kept;
  }
  if (fps) out.fps = fps.map((s) => clamp(s, L.maxStageSeconds));
  if (lost) out.lost = clamp(lost, L.batchesPerSession);
  if (hid) out.hid = stageS(hid);
  if (idle) out.idle = stageS(idle);
  if (menu) out.menu = stageS(menu);
  const paths = walked(l, path ?? []);
  if (paths.length) out.path = paths;
  const driven = tally(veh, (id) => (l.vehicles.has(id) ? id : null), L.maxStageSeconds);
  if (driven) out.veh = driven;
  const used = tally(wpn, (id) => (l.weapons.has(id) ? id : null), MAX_PRESSES);
  if (used) out.wpn = used;
  const hurt = tally(dmg, (id) => (FALL.has(id) || l.causes.has(id) ? id : "unknown"), MAX_PRESSES);
  if (hurt) out.dmg = hurt;
  return { batch: out as SanitizedBatch, dropped };
}

function capEvents(ev: readonly TelemetryEvent[], seq: number): TelemetryEvent[] {
  const keep = ev.map(() => true);
  const once = new Set<string>();
  const counts = new Map<string, number>();
  const capped = (kind: keyof typeof BATCH_CAPS) => {
    const n = (counts.get(kind) ?? 0) + 1;
    counts.set(kind, n);
    return n > BATCH_CAPS[kind];
  };
  const first = (key: string) => {
    if (once.has(key)) return false;
    once.add(key);
    return true;
  };
  const openQuits: number[] = [];
  const pairs: [number, number][] = [];
  const bareResumes: number[] = [];
  ev.forEach((e, j) => {
    switch (e.e) {
      case "begin":
        keep[j] = seq === 0 && first("begin");
        return;
      case "end":
        keep[j] = first("end");
        return;
      case "stage":
        keep[j] = e.n <= 1 ? first(`stage:${e.q}#${e.i}`) : !capped("stage");
        return;
      case "stage_done":
        keep[j] = e.n <= 1 ? first(`done:${e.q}#${e.i}`) : !capped("stage_done");
        return;
      case "boss":
        keep[j] = first(`boss:${e.ref}#${e.n}`) && !capped("boss");
        return;
      case "quit":
        openQuits.push(j);
        return;
      case "resume": {
        const q = openQuits.pop();
        if (q === undefined) bareResumes.push(j);
        else pairs.push([q, j]);
        return;
      }
      default:
        keep[j] = !capped(e.e);
    }
  });
  pairs.forEach(([q, r], n) => {
    keep[q] = keep[r] = n < BATCH_CAPS.quitPairs;
  });
  openQuits.forEach((j, n) => (keep[j] = n === openQuits.length - 1));
  bareResumes.forEach((j, n) => (keep[j] = n === 0));
  return ev.filter((_e, j) => keep[j]);
}
