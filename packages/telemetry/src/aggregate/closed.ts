/**
 * The closed set: what one version of a game allows in its play data, taken from the game's
 * own stored bundle, never from a client.
 *
 * The ingest route is an anonymous write channel, and the export commits what it folds to the
 * repository (and, through lessons, into model prompts). So the rule is: nothing a client sent
 * reaches a committed file unless it is a member of a closed set the code already knows. Every
 * string in a batch is checked here against the game's spec (quest ids, stage indexes, areas,
 * bosses, what can knock the player down) or against a fixed list in `@gen/spec` (fall words,
 * action names); the objective kind of a stage, whether a quest is main, a mission's kind and
 * the header's kind and difficulty are not taken from the client at all but written from the
 * spec. `foldBatch` takes only the branded `SanitizedBatch` this module returns.
 */
import {
  FALL_WORDS, TELEMETRY_ACTIONS, TELEMETRY_LIMITS, telemetryKindOf,
  type GameSpec, type TelemetryBatch, type TelemetryEvent, type TelemetryGrid, type TelemetryKind,
} from "@gen/spec";
import { gridShape, type GridShape } from "../record/grid";
import { dict, getOwn } from "./util";

/** What one version of a game allows, taken from its own stored bundle, never from a client. */
export interface ClosedSet {
  /** Quest id to the objective type of each of its stages, in order (index = stage). */
  stages: Record<string, string[]>;
  /** Quest ids that are main quests, and quest ids that are open-world missions with their mission kind. */
  main: string[];
  missions: Record<string, "story" | "side" | "activity" | "finale">;
  /** Area ids of the built world, and for open worlds the district (region) ids, which the recorder also reports as areas. */
  areas: string[];
  bosses: string[];
  /** Spec ids that can be the cause of a fall: enemies, bosses, vehicles, creatures (and the peds and objects the recorder can name). */
  causes: string[];
  /**
   * Size in tiles of each area of the built world (`world.areas[id].w/h`). Grids and tile
   * coordinates are checked against it; an area without a size here (an open world's district
   * ids, or a closed set made without sizes) keeps no grid, no fall and no stuck report.
   */
  areaSizes: Record<string, { w: number; h: number }>;
  kind: TelemetryKind;
  difficulty: "relaxed" | "standard" | "tough";
}

declare const sanitized: unique symbol;
/**
 * A batch every string of which is from a closed set, with no build id. Only `sanitizeBatch`
 * makes one, and only one can be folded.
 */
export type SanitizedBatch = Omit<TelemetryBatch, "build"> & { readonly [sanitized]: true };

/**
 * The one grid shape the recorder uses for an area of `w` by `h` tiles (record/grid.ts, the same
 * function), so the closed set and the recorder cannot drift.
 */
export function allowedGridShape(w: number, h: number): GridShape {
  return gridShape(w, h);
}

/**
 * `__proto__` is a valid id by the pattern, but it cannot be a key of a JSON object safely
 * (parsers and spreads treat it as the prototype), so it is never in a closed set: events that
 * name it are dropped. Every other id (`constructor`, `toString`, ...) is kept; the aggregator's
 * maps have no prototype.
 */
const safeKey = (id: string) => id !== "__proto__";

/**
 * `areaSizes` (tiles, from the built world: `world.areas[id].w/h`) is optional so older callers
 * compile; without it no grid, fall or stuck report is kept.
 */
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
  const causes = new Set<string>([
    ...spec.enemies.map((e) => e.id), ...bosses,
    ...(spec.vehicles ?? []).map((v) => v.id), ...(spec.creatures ?? []).map((c) => c.id),
    ...(spec.peds ?? []).map((p) => p.id), ...spec.objects.map((o) => o.id),
  ].filter(safeKey));
  return {
    stages, main: main.sort(), missions, areas: [...areas].sort(), bosses: [...bosses].sort(),
    causes: [...causes].sort(), areaSizes: sizes, kind: telemetryKindOf(spec), difficulty: spec.meta.difficulty ?? "standard",
  };
}

/**
 * Most events of each kind one batch keeps. A batch covers TELEMETRY_LIMITS.flushSeconds (30)
 * seconds of play, and the recorder cannot produce more than these in that time (a stuck report
 * needs 45 seconds without progress, a fall needs the player knocked down and back up), so a
 * batch over a cap is not real play: the rest are dropped and counted. Some kinds are capped
 * harder by key: one `begin` (and only in a `seq` 0 batch), one `end`, one first reach
 * (`stage` with n <= 1) and one first finish (`stage_done` with n <= 1) per stage, one `boss`
 * event per (boss, attempt), and of the quits not taken back by a resume in the same batch
 * only the last counts (with at most one resume of an earlier batch's quit).
 */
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
  /** Quit and resume pairs inside one batch (a page hidden and shown again). */
  quitPairs: 10,
  restart: 6,
} as const;

/** Tiles a coordinate may lie outside its area and still be clamped onto its edge; further out the point is not in the area. */
export const TILE_MARGIN = 8;

const L = TELEMETRY_LIMITS;
const clamp = (x: number, max: number) => (x > max ? max : x < 0 ? 0 : x);
const own = (r: object, k: string) => Object.prototype.hasOwnProperty.call(r, k);
const FALL = new Set<string>(FALL_WORDS);
const ACTIONS = new Set<string>(TELEMETRY_ACTIONS);
/** Presses of one action in one batch, and seconds in one frame-rate bucket or grid cell, at most. */
const MAX_PRESSES = 5_000;

interface Lookup {
  c: ClosedSet;
  sizes: Record<string, { w: number; h: number }>;
  main: Set<string>;
  areas: Set<string>;
  bosses: Set<string>;
  causes: Set<string>;
}

const lookups = new WeakMap<ClosedSet, Lookup>();
function lookup(c: ClosedSet): Lookup {
  let l = lookups.get(c);
  if (!l) {
    l = { c, sizes: c.areaSizes ?? dict(), main: new Set(c.main), areas: new Set(c.areas), bosses: new Set(c.bosses), causes: new Set(c.causes) };
    lookups.set(c, l);
  }
  return l;
}

/** The objective type of (q, i), or null when it is not a stage of the game. */
function kindAt(l: Lookup, q: string | undefined, i: number | undefined): string | null {
  if (q === undefined || i === undefined || !own(l.c.stages, q)) return null;
  return l.c.stages[q]![i] ?? null;
}

/** A tile coordinate clamped into [0, size - 1], or null when it lies more than TILE_MARGIN outside. */
function inside(x: number, size: number): number | null {
  if (x < -TILE_MARGIN || x > size - 1 + TILE_MARGIN) return null;
  return clamp(x, size - 1);
}

/** (x, y) clamped into an area of known size, or null when the size is unknown or the point is outside. */
function pointIn(l: Lookup, a: string, x: number, y: number): { x: number; y: number } | null {
  const z = getOwn(l.sizes, a);
  if (!z) return null;
  const cx = inside(x, z.w);
  const cy = inside(y, z.h);
  return cx === null || cy === null ? null : { x: cx, y: cy };
}

/** The optional `q`, `i`, `k` of an event: kept (with `k` from the spec) when they name a stage of the game, else removed. */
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

const stageS = (x: number) => clamp(x, L.maxStageSeconds);
const sessionS = (x: number) => clamp(x, L.maxSessionSeconds);
const counter = (x: number) => clamp(x, L.maxCounter);

/** One event with every string from the closed set, or null when it names something the game does not have. */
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
      // Reading time is part of the stage: at most its dt.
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
      // A stage the quest does not have is no mission event of this game: nothing of it counts.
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
      const { gx, gy, ...rest } = ev;
      const g = gx !== undefined && gy !== undefined ? pointIn(l, ev.a, gx, gy) : null;
      return at(l, { ...rest, ...p, ...(g ? { gx: g.x, gy: g.y } : {}), dt: stageS(ev.dt) });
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
    case "quit":
      return optBoss(l, optArea(l, at(l, { ...ev, played: sessionS(ev.played) })));
    case "resume":
      return optBoss(l, optArea(l, at(l, ev.played === undefined ? ev : { ...ev, played: sessionS(ev.played) })));
    case "restart":
      return at(l, ev);
    case "end":
      return { ...ev, played: sessionS(ev.played), falls: counter(ev.falls) };
  }
}

/**
 * The batch with every string from the closed set: events that name a quest, stage, area,
 * boss, mission or re-entry the game does not have are dropped (and counted); optional stage
 * and area fields that do not name one are removed; objective kinds, main and mission kinds
 * and the header's kind and difficulty come from the closed set; fall causes outside it become
 * "unknown"; actions the engine does not have are removed; grids of unknown areas go; the
 * build id goes; durations and counters are clamped to sane maxima.
 */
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
  const { build: _build, grid, acts, rebound, fps, auto, cam, ...head } = batch;
  const out: TelemetryBatch = {
    ...head,
    kind: closed.kind,
    diff: closed.difficulty,
    ...(cam ? { cam } : {}),
    ...(auto ? { auto: true as const } : {}),
    played: stageS(batch.played),
    wall: stageS(batch.wall),
    ev: kept,
  };
  const grids: TelemetryGrid[] = [];
  const gridAreas = new Set<string>();
  for (const g of grid ?? []) {
    // One grid per area per batch, of exactly the shape the recorder uses for that area's size.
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
  return { batch: out as SanitizedBatch, dropped };
}

/**
 * The events of one batch within BATCH_CAPS, in their order: what one batch can add to a
 * session's counts is what 30 seconds of play can, so a batch cannot invent sessions, wins,
 * first reaches or boss fights.
 */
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
  // Quits and resumes: a resume takes back the latest quit before it in the batch.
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
  // Pairs cancel; past the cap both halves go. Of the quits not taken back only the last
  // counts, and of the resumes of an earlier batch's quit only the first.
  pairs.forEach(([q, r], n) => {
    keep[q] = keep[r] = n < BATCH_CAPS.quitPairs;
  });
  openQuits.forEach((j, n) => (keep[j] = n === openQuits.length - 1));
  bareResumes.forEach((j, n) => (keep[j] = n === 0));
  return ev.filter((_e, j) => keep[j]);
}
