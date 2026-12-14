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
  type GameSpec, type TelemetryBatch, type TelemetryEvent, type TelemetryKind,
} from "@gen/spec";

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
  kind: TelemetryKind;
  difficulty: "relaxed" | "standard" | "tough";
}

declare const sanitized: unique symbol;
/**
 * A batch every string of which is from a closed set, with no build id. Only `sanitizeBatch`
 * makes one, and only one can be folded.
 */
export type SanitizedBatch = Omit<TelemetryBatch, "build"> & { readonly [sanitized]: true };

export function closedSetFromSpec(spec: GameSpec, areaIds: readonly string[]): ClosedSet {
  const stages: ClosedSet["stages"] = {};
  const main: string[] = [];
  const missions: ClosedSet["missions"] = {};
  for (const q of spec.quests) {
    stages[q.id] = q.stages.map((s) => s.objective.type);
    if (q.main) main.push(q.id);
    if (q.mission) missions[q.id] = q.mission.kind ?? "story";
  }
  const areas = new Set(areaIds);
  if (spec.open) for (const r of spec.regions) areas.add(r.id);
  const bosses = spec.bosses.map((b) => b.id);
  const causes = new Set<string>([
    ...spec.enemies.map((e) => e.id), ...bosses,
    ...(spec.vehicles ?? []).map((v) => v.id), ...(spec.creatures ?? []).map((c) => c.id),
    ...(spec.peds ?? []).map((p) => p.id), ...spec.objects.map((o) => o.id),
  ]);
  return {
    stages, main: main.sort(), missions, areas: [...areas].sort(), bosses: [...bosses].sort(),
    causes: [...causes].sort(), kind: telemetryKindOf(spec), difficulty: spec.meta.difficulty ?? "standard",
  };
}

const L = TELEMETRY_LIMITS;
const clamp = (x: number, max: number) => (x > max ? max : x < 0 ? 0 : x);
const own = (r: object, k: string) => Object.prototype.hasOwnProperty.call(r, k);
const FALL = new Set<string>(FALL_WORDS);
const ACTIONS = new Set<string>(TELEMETRY_ACTIONS);
/** Presses of one action in one batch, and seconds in one frame-rate bucket or grid cell, at most. */
const MAX_PRESSES = 5_000;

interface Lookup {
  c: ClosedSet;
  main: Set<string>;
  areas: Set<string>;
  bosses: Set<string>;
  causes: Set<string>;
}

const lookups = new WeakMap<ClosedSet, Lookup>();
function lookup(c: ClosedSet): Lookup {
  let l = lookups.get(c);
  if (!l) {
    l = { c, main: new Set(c.main), areas: new Set(c.areas), bosses: new Set(c.bosses), causes: new Set(c.causes) };
    lookups.set(c, l);
  }
  return l;
}

/** The objective type of (q, i), or null when it is not a stage of the game. */
function kindAt(l: Lookup, q: string | undefined, i: number | undefined): string | null {
  if (q === undefined || i === undefined || !own(l.c.stages, q)) return null;
  return l.c.stages[q]![i] ?? null;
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
      return { e: "stage_done", t: ev.t, q: ev.q, i: ev.i, k, dt: stageS(ev.dt), falls: counter(ev.falls), n: counter(ev.n) };
    }
    case "quest_done":
      if (!own(c.stages, ev.q)) return null;
      return { e: "quest_done", t: ev.t, q: ev.q, dt: stageS(ev.dt), ...(l.main.has(ev.q) ? { main: true } : {}) };
    case "mission": {
      if (!own(c.stages, ev.q)) return null;
      const mk = own(c.missions, ev.q) ? c.missions[ev.q] : undefined;
      const okI = ev.i !== undefined && kindAt(l, ev.q, ev.i) !== null;
      return { e: "mission", t: ev.t, q: ev.q, ...(okI ? { i: ev.i } : {}), s: ev.s, ...(mk ? { mk } : {}) };
    }
    case "fall": {
      if (!l.areas.has(ev.a)) return null;
      const by = FALL.has(ev.by) || l.causes.has(ev.by) ? ev.by : "unknown";
      return optBoss(l, at(l, { ...ev, by }));
    }
    case "stuck":
      if (!l.areas.has(ev.a)) return null;
      return at(l, { ...ev, dt: stageS(ev.dt) });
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
  const ev: TelemetryEvent[] = [];
  let dropped = 0;
  for (const e of batch.ev) {
    const x = event(l, e);
    if (x) ev.push(x);
    else dropped++;
  }
  const { build: _build, grid, acts, rebound, fps, auto, cam, ...head } = batch;
  const out: TelemetryBatch = {
    ...head,
    kind: closed.kind,
    diff: closed.difficulty,
    ...(cam ? { cam } : {}),
    ...(auto ? { auto: true as const } : {}),
    played: stageS(batch.played),
    wall: stageS(batch.wall),
    ev,
  };
  const grids = (grid ?? []).filter((g) => l.areas.has(g.a))
    .map((g) => ({ ...g, c: g.c.map((n, j) => (j % 2 === 1 ? clamp(n, L.maxStageSeconds) : n)) }));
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
