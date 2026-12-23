import {
  SessionTrace, TELEMETRY_LIMITS, type GameTraces, type ProbeFile, type SessionEnd, type TelemetryEvent,
} from "@gen/spec";
import type { SanitizedBatch } from "./closed";
import { traceIdOf } from "./traceId";
import { dict } from "./util";

export interface TraceItem {
  day: string;
  batch: Omit<SanitizedBatch, "grid">;
}

export function traceItem(batch: SanitizedBatch, day: string): TraceItem {
  const { grid: _grid, ...rest } = batch;
  return { day, batch: rest };
}

const L = TELEMETRY_LIMITS;
const FINEST_STEP = 5;
const DEADLY_FAULTS = new Set(["webgl_lost", "renderer_failed", "script_error"]);
const NOT_PLAY = new Set<TelemetryEvent["e"]>(["quit", "resume", "fault", "ui", "cam"]);

const tenth = (s: number) => Math.round(s * 10) / 10;
const add = (a: number, b: number | undefined) => tenth(a + tenth(b ?? 0));
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function parseSeqs(text: string): Set<number> {
  const out = new Set<number>();
  for (const part of text.split(",")) {
    const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(part);
    if (m) for (let n = Number(m[1]); n <= Number(m[2] ?? m[1]); n++) out.add(n);
  }
  return out;
}

export function seqRanges(seqs: ReadonlySet<number>): string {
  const out: [number, number][] = [];
  for (const n of [...seqs].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && last[1] === n - 1) last[1] = n;
    else out.push([n, n]);
  }
  return out.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(",");
}

export function endOf(events: readonly TelemetryEvent[]): SessionEnd {
  let end: SessionEnd | null = null;
  let fault: TelemetryEvent | null = null;
  let away = false;
  for (const e of events) {
    if (e.e === "end") end = e.r;
    else if (e.e === "restart") end = null;
    if (e.e === "fault") {
      if (DEADLY_FAULTS.has(e.why)) fault = e;
      else if (e.why === "webgl_restored" && fault?.e === "fault" && fault.why === "webgl_lost") fault = null;
    } else if (!NOT_PLAY.has(e.e)) fault = null;
    if (e.e === "quit") away = true;
    else if (e.e === "resume") away = false;
  }
  return end ?? (fault ? "fault" : away ? "quit" : "open");
}

type Step = [t: number, a: string, x: number, y: number];

function stepsOf(path: SessionTrace["path"]): Step[] {
  const out: Step[] = [];
  for (const { a, p } of path) for (let j = 0; j + 2 < p.length; j += 3) out.push([p[j]!, a, p[j + 1]!, p[j + 2]!]);
  return out;
}

function thinned(steps: Step[]): Step[] {
  steps.sort((p, q) => p[0] - q[0] || cmp(p[1], q[1]) || p[2] - q[2] || p[3] - q[3]);
  const until = steps[steps.length - 1]?.[0] ?? 0;
  let seconds = FINEST_STEP;
  while (Math.floor(until / seconds) >= L.tracePathPoints) seconds *= 2;
  let last = -1;
  return steps.filter(([t]) => {
    const slot = Math.floor(t / seconds);
    const first = slot !== last;
    last = slot;
    return first;
  });
}

function pathOf(steps: readonly Step[]): SessionTrace["path"] {
  const out: SessionTrace["path"] = [];
  for (const [t, a, x, y] of steps) {
    let last = out[out.length - 1];
    if (last?.a !== a) out.push((last = { a, p: [] }));
    last.p.push(t, x, y);
  }
  return out;
}

function capped(b: SessionTrace["b"]): { b: SessionTrace["b"]; cut: number } {
  const total = b.reduce((n, x) => n + x.ev.length, 0);
  const cut = Math.max(0, total - L.traceEvents);
  if (cut === 0) return { b, cut };
  let n = 0;
  const kept = b.map(({ q, ev }) => ({ q, ev: ev.filter(() => n++ < L.traceHead || n > L.traceHead + cut) }));
  return { b: kept.filter((x) => x.ev.length > 0), cut };
}

function newTrace(id: string, day: string, batch: TraceItem["batch"]): SessionTrace {
  return {
    id, day, gv: batch.gv,
    ...(batch.auto ? { auto: true as const } : {}),
    ...(batch.probe ? { probe: true as const } : {}),
    dev: batch.dev, inp: [], r: [],
    played: 0, wall: 0, hidden: 0, idle: 0, menu: 0,
    seqs: "", missing: 0, lost: 0, began: false, end: "open",
    acts: {}, rebound: [], b: [], path: [], cut: 0,
  };
}

function merged(a: Record<string, number> | undefined, b: Record<string, number> | undefined): Record<string, number> {
  const out = dict<number>();
  for (const [k, n] of [...Object.entries(a ?? {}), ...Object.entries(b ?? {})].sort(([p], [q]) => cmp(p, q))) out[k] = add(out[k] ?? 0, n);
  return out;
}

function used<T extends string>(have: readonly T[] | undefined, value: T | undefined, first: boolean): T[] {
  if (value === undefined || have?.includes(value)) return [...(have ?? [])];
  return first ? [value, ...(have ?? [])] : [...(have ?? []), value];
}

function addBatch(t: SessionTrace, seqs: Set<number>, { day, batch }: TraceItem): boolean {
  if (seqs.has(batch.seq)) return false;
  const first = [...seqs].every((n) => n > batch.seq);
  seqs.add(batch.seq);
  if (day < t.day) t.day = day;
  if (first) t.dev = batch.dev;
  t.inp = used(t.inp, batch.inp, first);
  t.r = used(t.r, batch.r, first);
  if (batch.cam) t.cam = used(t.cam, batch.cam, first);
  if (batch.scr && (first || !t.scr)) t.scr = batch.scr;
  if (batch.load && (first || !t.load)) t.load = batch.load;
  if (batch.fps) t.fps = batch.fps.map((n, i) => (t.fps?.[i] ?? 0) + n);
  t.played = add(t.played, batch.played);
  t.wall = add(t.wall, batch.wall);
  t.hidden = add(t.hidden, batch.hid);
  t.idle = add(t.idle, batch.idle);
  t.menu = add(t.menu, batch.menu);
  t.lost += batch.lost ?? 0;
  t.began ||= batch.ev.some((e) => e.e === "begin");
  t.acts = merged(t.acts, batch.acts);
  t.rebound = [...new Set([...t.rebound, ...(batch.rebound ?? [])])].sort();
  for (const k of ["veh", "wpn", "dmg"] as const) if (batch[k]) t[k] = merged(t[k], batch[k]);
  if (batch.ev.length) t.b.push({ q: batch.seq, ev: batch.ev });
  t.path.push(...(batch.path ?? []));
  return true;
}

function extend(trace: SessionTrace, items: readonly TraceItem[]): SessionTrace | null {
  const t = structuredClone(trace);
  const seqs = parseSeqs(t.seqs);
  if (items.map((x) => addBatch(t, seqs, x)).every((added) => !added)) return null;
  t.b.sort((p, q) => p.q - q.q);
  const { b, cut } = capped(t.b);
  t.b = b;
  t.cut += cut;
  t.path = pathOf(thinned(stepsOf(t.path)));
  t.seqs = seqRanges(seqs);
  t.missing = Math.max(...seqs) + 1 - seqs.size;
  t.end = endOf(b.flatMap((x) => x.ev));
  return SessionTrace.parse(t);
}

const keyOf = (id: string, x: { auto?: true; probe?: true }) => `${id}|${x.auto ? "a" : ""}|${x.probe ? "p" : ""}`;

function mergeTraces<T extends SessionTrace>(
  have: readonly T[], items: readonly TraceItem[], label: (t: SessionTrace, game: string) => T,
): { traces: T[]; changed: boolean } {
  const byKey = new Map(have.map((t) => [keyOf(t.id, t), t]));
  const news = new Map<string, TraceItem[]>();
  for (const item of items) {
    const key = keyOf(traceIdOf(item.batch.g, item.batch.s), item.batch);
    const list = news.get(key);
    if (list) list.push(item);
    else news.set(key, [item]);
  }
  let changed = false;
  for (const [key, list] of news) {
    list.sort((a, b) => a.batch.seq - b.batch.seq);
    const { day, batch } = list[0]!;
    const next = extend(byKey.get(key) ?? newTrace(traceIdOf(batch.g, batch.s), day, batch), list);
    if (!next) continue;
    byKey.set(key, label(next, batch.g));
    changed = true;
  }
  const traces = [...byKey.entries()].sort(([a, s], [b, t]) => cmp(s.day, t.day) || cmp(a, b)).map(([, t]) => t);
  return { traces, changed };
}

function newest(traces: readonly SessionTrace[], max: number, epoch: number): Set<SessionTrace> {
  const old = traces.filter((t) => t.gv < epoch);
  const current = traces.filter((t) => t.gv >= epoch);
  return new Set([...old, ...current].slice(-max));
}

export const TRACE_NOTES = [
  "Each entry is one play: its checked events in order, with the seconds since the play began, and its totals. An id is a hash made by the export; it leads to no person and no address.",
  "Nothing here says which plays are the same person's. The people counts in the game's summary count addresses per day, not persons.",
  "A play marked auto was made by a script (the study's players, flow checks), not by a person.",
  `cut counts the events left out of a long play: the first ${L.traceHead} and the newest are kept, ${L.traceEvents} in all.`,
  "missing counts the batches of a play that never arrived, so events can be absent there; lost counts the batches the page itself gave up on.",
  `rotated counts the plays removed to keep the newest ${L.traceSessions} of people and ${L.traceAutoSessions} automated ones; plays of versions before the current content go first.`,
] as const;

export function mergeGameTraces(
  have: GameTraces | null, items: readonly TraceItem[], opts: { game: string; day: string; epochs: readonly number[] },
): GameTraces | null {
  const { traces, changed } = mergeTraces(have?.sessions ?? [], items, (t) => t);
  if (!changed) return have;
  const epoch = Math.max(1, ...opts.epochs);
  const people = newest(traces.filter((t) => !t.auto), L.traceSessions, epoch);
  const scripted = newest(traces.filter((t) => t.auto), L.traceAutoSessions, epoch);
  const sessions = traces.filter((t) => people.has(t) || scripted.has(t));
  const version = Math.max(...sessions.map((t) => t.gv));
  const like = [...items].reverse().find((x) => x.batch.gv === version)?.batch;
  return {
    v: 1, game: opts.game, generatedAt: opts.day, epoch, version,
    kind: like?.kind ?? have!.kind, difficulty: like?.diff ?? have!.difficulty,
    sessions, rotated: (have?.rotated ?? 0) + traces.length - sessions.length, notes: [...TRACE_NOTES],
  };
}

export function mergeProbes(have: ProbeFile | null, items: readonly TraceItem[], day: string): ProbeFile | null {
  const { traces, changed } = mergeTraces(have?.sessions ?? [], items, (t, game) => ({ ...t, game }));
  if (!changed) return have;
  const sessions = traces.slice(-L.probeSessions);
  return { v: 1, generatedAt: day, sessions, rotated: (have?.rotated ?? 0) + traces.length - sessions.length };
}
