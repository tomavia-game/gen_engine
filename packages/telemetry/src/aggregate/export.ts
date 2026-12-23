import {
  TELEMETRY_LIMITS, TelemetryBatch, parseGameSummary, parseGameTraces, parseProbeFile,
  type Calibration, type GameTraces, type Lessons, type TelemetryIndex,
} from "@gen/spec";
import { autoSessions, canonical, foldBatch, hasPlay, isGameAcc, loadAcc, mergeAcc, newGameAcc, type GameAcc } from "./acc";
import type { Baseline, Baselines } from "./baseline";
import { baselineKey } from "./baseline";
import { buildCalibration, type CalibrationOptions } from "./calibration";
import { buildIndex } from "./catalog";
import { sanitizeBatch, type ClosedSet } from "./closed";
import { SessionGuard } from "./session";
import { ONE_EPOCH, autoView, humanView, type EpochMap } from "./epoch";
import { buildLessons, lessonsMarkdown } from "./lessons";
import { humanAtFloor, summarizeGame, type ExportCursor } from "./summary";
import { mergeGameTraces, mergeProbes, traceItem, type TraceItem } from "./trace";
import { dict, isoDay, stableJson } from "./util";

export type RawSource = (
  day: string,
  afterKey: string | null,
  limit: number,
) => Promise<{ day: string; key: string; receivedAt: number; batch: TelemetryBatch; newSender?: boolean }[]>;

export interface ExportFs {
  read(path: string): Promise<string | null>;
  write(path: string, text: string): Promise<void>;
  list(path: string): Promise<string[]>;
  remove(path: string): Promise<void>;
}

export interface PendingStore {
  load(game: string): Promise<GameAcc | null>;
  remove(game: string): Promise<void>;
}

export interface ExportState {
  v: 1;
  cursor: ExportCursor | null;
  exports: number;
  lastExportAt: string | null;
}

export interface ExportOptions {
  source: RawSource;
  closed: (game: string, version: number) => Promise<ClosedSet | null>;
  epochs?: (game: string) => Promise<readonly number[]>;
  dir: string;
  now: number;
  settleMs?: number;
  baselines?: (game: string, version: number) => Promise<Baseline | null>;
  stepKind?: CalibrationOptions["stepKind"];
  baselineKind?: CalibrationOptions["baseline"];
  pooled?: (game: string) => Promise<boolean>;
  pageSize?: number;
  fs?: ExportFs;
  pending?: PendingStore;
  heldGames?: () => Promise<readonly string[]>;
  sessions?: SessionStateStore;
  cursorStore?: CursorStore;
  maxRows?: number;
  resume?: "next-day";
}

export interface PrivateCursor {
  v: 1;
  exports: number;
  cursor: ExportCursor | null;
  prev: ExportCursor | null;
}

export interface CursorStore {
  load(): Promise<unknown | null>;
  save(c: PrivateCursor): Promise<void>;
}

export const MAX_ROWS = 25_000;

export interface SessionStateStore {
  load(): Promise<unknown | null>;
  save(state: unknown): Promise<void>;
}

export interface ExportReport {
  read: number;
  skipped: number;
  drafts: number;
  unknown: number;
  dropped: number;
  games: string[];
  heldReleased: string[];
  probes: number;
  auto: Array<{ game: string; batches: number; sessions: number; won: number; stages: number }>;
  sessions: number;
  exports: number;
  cursor: ExportCursor | null;
  unsettled: boolean;
  more: boolean;
  wrote: string[];
  problems: string[];
  live: { lessons: Lessons; calibration: Calibration; index: TelemetryIndex } | null;
}

const DAY_MS = 86_400_000;
const TRACE_LINE = 4_000;
const SETTLE_MS = 120_000;

export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function nextDay(day: string): string {
  return utcDay(Date.parse(`${day}T00:00:00Z`) + DAY_MS);
}

function parseState(text: string | null): ExportState | "bad" | null {
  if (text === null) return null;
  try {
    const s = JSON.parse(text) as Partial<ExportState>;
    if (s.v !== 1 || typeof s.exports !== "number") return "bad";
    if (s.cursor !== null && (typeof s.cursor?.day !== "string" || typeof s.cursor?.key !== "string")) return "bad";
    return { v: 1, cursor: s.cursor ?? null, exports: s.exports, lastExportAt: typeof s.lastExportAt === "string" ? s.lastExportAt : null };
  } catch {
    return "bad";
  }
}

interface Opened {
  acc: GameAcc;
  releases: number;
  bad: boolean;
}

interface Held {
  acc: GameAcc;
  base: number;
}

function loadGame(text: string, game: string): Opened {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const s = parseGameSummary(raw);
  if (s && isGameAcc(s.acc, game)) return { acc: loadAcc(s.acc), releases: s.releases ?? 0, bad: false };
  return { acc: newGameAcc(game), releases: 0, bad: true };
}

function filePending(fs: ExportFs, dir: string): PendingStore {
  const path = (game: string) => `${dir}/pending/${game}.json`;
  return {
    async load(game) {
      const text = await fs.read(path(game));
      if (text === null) return null;
      try {
        return JSON.parse(text) as GameAcc;
      } catch {
        return {} as GameAcc;
      }
    },
    remove: (game) => fs.remove(path(game)),
  };
}

async function loadHeld(pending: PendingStore, game: string, problems: string[]): Promise<Held | null> {
  const stored = await pending.load(game);
  if (stored === null) return null;
  if (!isGameAcc(stored, game)) {
    problems.push(`The held-back numbers of ${game} could not be read; they are removed.`);
    return { acc: newGameAcc(game), base: 0 };
  }
  const { seen: _seen, base, ...acc } = loadAcc(stored);
  return { acc, base: base ?? 0 };
}

async function nodeFs(): Promise<ExportFs> {
  const fs = await import(/* webpackIgnore: true */ /* @vite-ignore */ "node:fs/promises");
  const path = await import(/* webpackIgnore: true */ /* @vite-ignore */ "node:path");
  return {
    async read(p) {
      try {
        return await fs.readFile(p, "utf8");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async write(p, text) {
      await fs.mkdir(path.dirname(p), { recursive: true });
      const tmp = `${p}.tmp`;
      await fs.writeFile(tmp, text, "utf8");
      await fs.rename(tmp, p);
    },
    async list(p) {
      try {
        return await fs.readdir(p);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
      }
    },
    async remove(p) {
      await fs.rm(p, { force: true });
    },
  };
}

const GAME_FILE = /^([a-z0-9]{8,32})\.json$/;

export function publicCursor(c: ExportCursor | null): ExportCursor | null {
  return c ? { day: c.day, key: "" } : null;
}

function parsePrivateCursor(value: unknown): PrivateCursor | null {
  const x = value as Partial<PrivateCursor> | null;
  const ok = (c: unknown) => c === null || (!!c && typeof (c as ExportCursor).day === "string" && typeof (c as ExportCursor).key === "string");
  return x && typeof x === "object" && x.v === 1 && typeof x.exports === "number" && ok(x.cursor) && ok(x.prev) ? (x as PrivateCursor) : null;
}

export class PositionMismatch extends Error {}

export function startCursor(state: ExportState, priv: PrivateCursor | null, resume?: "next-day"): ExportCursor | null {
  if (priv && priv.exports === state.exports) return priv.cursor;
  if (priv && priv.exports === state.exports + 1) return priv.prev;
  if (!priv && (!state.cursor || state.cursor.key !== "")) return state.cursor;
  if (resume === "next-day") {
    const day = state.cursor?.day ?? priv?.cursor?.day;
    return day ? { day: nextDay(day), key: "" } : null;
  }
  throw new PositionMismatch(
    priv
      ? `the export's private position belongs to export ${priv.exports} but state.json is at export ${state.exports}; nothing was read`
      : `state.json is at export ${state.exports} but the export's private position is missing; nothing was read`,
  );
}

async function readStored<T>(fs: ExportFs, path: string, parse: (value: unknown) => T | null, problems: string[]): Promise<T | null> {
  const text = await fs.read(path);
  if (text === null) return null;
  let value: T | null = null;
  try {
    value = parse(JSON.parse(text));
  } catch {
    value = null;
  }
  if (value === null) problems.push(`${path.split("/").slice(-2).join("/")} could not be read; it starts over from this run.`);
  return value;
}

export async function runExport(opts: ExportOptions): Promise<ExportReport> {
  const fs = opts.fs ?? (await nodeFs());
  const dir = opts.dir.replace(/\/+$/, "");
  const settle = opts.settleMs ?? SETTLE_MS;
  const page = opts.pageSize ?? 500;
  const maxRows = opts.maxRows ?? MAX_ROWS;
  const problems: string[] = [];
  const pending = opts.pending ?? filePending(fs, dir);
  const sessionStore: SessionStateStore = opts.sessions ?? {
    load: async () => {
      const text = await fs.read(`${dir}/pending/sessions.json`);
      return text === null ? null : (JSON.parse(text) as unknown);
    },
    save: (state) => fs.write(`${dir}/pending/sessions.json`, stableJson(state)),
  };
  const cursorStore: CursorStore = opts.cursorStore ?? {
    load: async () => {
      const text = await fs.read(`${dir}/pending/cursor.json`);
      return text === null ? null : (JSON.parse(text) as unknown);
    },
    save: (c) => fs.write(`${dir}/pending/cursor.json`, stableJson(c)),
  };

  const gameFiles = (await fs.list(`${dir}/games`)).filter((f) => GAME_FILE.test(f)).sort();
  const files = new Map<string, Opened | null>();
  const fileOf = async (game: string): Promise<Opened | null> => {
    let f = files.get(game);
    if (f === undefined) {
      const text = await fs.read(`${dir}/games/${game}.json`);
      f = text === null ? null : loadGame(text, game);
      if (f?.bad) problems.push(`games/${game}.json could not be read; the game's numbers start over from this run.`);
      files.set(game, f);
    }
    return f;
  };
  const opened = new Map<string, Opened>();
  const spent = new Set<string>();
  const heldReleased: string[] = [];
  const touched = new Set<string>();
  const looked = new Set<string>();
  const takeHeld = async (game: string): Promise<void> => {
    if (looked.has(game)) return;
    looked.add(game);
    const held = await loadHeld(pending, game, problems);
    if (!held) return;
    spent.add(game);
    if (!hasPlay(held.acc)) return;
    const file = await fileOf(game);
    if (file && !file.bad && held.base !== file.releases) {
      problems.push(`The held-back numbers of ${game} belong to an earlier release of its file, which holds them already; they are removed.`);
      return;
    }
    opened.set(game, { acc: mergeAcc(file?.acc ?? newGameAcc(game), held.acc), releases: Math.max(file?.releases ?? 0, held.base), bad: false });
    heldReleased.push(game);
    touched.add(game);
  };
  const openGame = async (game: string): Promise<Opened> => {
    await takeHeld(game);
    let o = opened.get(game);
    if (!o) opened.set(game, (o = (await fileOf(game)) ?? { acc: newGameAcc(game), releases: 0, bad: false }));
    return o;
  };
  let state = parseState(await fs.read(`${dir}/state.json`));
  const stateBad = state === "bad";
  let priv: PrivateCursor | null = null;
  try {
    priv = parsePrivateCursor(await cursorStore.load());
  } catch {
    problems.push("The export's private position could not be read.");
  }
  if (state === "bad") {
    problems.push(`state.json could not be read; reading again from ${priv?.cursor ? `the export's private position (${priv.cursor.day})` : "the oldest raw data kept"}.`);
    state = priv ? { v: 1, cursor: publicCursor(priv.cursor), exports: priv.exports, lastExportAt: null } : { v: 1, cursor: null, exports: 0, lastExportAt: null };
  } else if (state === null) {
    state = { v: 1, cursor: null, exports: 0, lastExportAt: null };
  }
  const start = startCursor(state, priv, opts.resume);
  let guardState: unknown = null;
  try {
    guardState = await sessionStore.load();
  } catch {
    problems.push("The per-session state could not be read; sessions in progress start over from this run.");
  }
  const guard = SessionGuard.from(guardState, opts.now);
  for (const game of (await opts.heldGames?.()) ?? []) await takeHeld(game);

  const today = utcDay(opts.now);
  let day = start?.day ?? utcDay(opts.now - TELEMETRY_LIMITS.retentionDays * DAY_MS);
  let cursor = start;
  let read = 0;
  let skipped = 0;
  let sessions = 0;
  let drafts = 0;
  let unknown = 0;
  let dropped = 0;
  let rowsSeen = 0;
  let unsettled = false;
  let more = false;
  const closedCache = new Map<string, Promise<ClosedSet | null>>();
  const closedOf = (game: string, version: number) => {
    const key = `${game}@${version}`;
    let c = closedCache.get(key);
    if (!c) closedCache.set(key, (c = opts.closed(game, version)));
    return c;
  };
  const autoTouched = new Set<string>();
  const played = new Map<string, TraceItem[]>();
  const probes: TraceItem[] = [];
  walk: while (day <= today) {
    let after = start && start.day === day && start.key !== "" ? start.key : null;
    for (;;) {
      const rows = await opts.source(day, after, page);
      for (const row of rows) {
        if (row.receivedAt > opts.now - settle) {
          unsettled = true;
          break walk;
        }
        if (rowsSeen >= maxRows) {
          more = true;
          break walk;
        }
        rowsSeen++;
        const here = { day, key: row.key };
        const parsed = TelemetryBatch.safeParse(row.batch);
        const closed = !parsed.success || parsed.data.gv === 0 ? null : await closedOf(parsed.data.g, parsed.data.gv);
        if (!parsed.success) {
          skipped++;
        } else if (parsed.data.gv === 0) {
          skipped++;
          drafts++;
        } else if (!closed) {
          skipped++;
          unknown++;
        } else {
          const { g: game, auto, seq } = parsed.data;
          const clean = sanitizeBatch(parsed.data, closed);
          dropped += clean.dropped;
          const item = traceItem(clean.batch, utcDay(row.receivedAt));
          if (clean.batch.probe) {
            probes.push(item);
          } else {
            const o = await openGame(game);
            touched.add(game);
            const items = played.get(game);
            if (items) items.push(item);
            else played.set(game, [item]);
            const admitted = guard.admit(clean.batch, row.receivedAt);
            if (admitted) {
              foldBatch(o.acc, admitted, { newSender: row.newSender === true });
              if (auto) autoTouched.add(game);
              read++;
              if (seq === 0) sessions++;
            } else {
              skipped++;
            }
          }
        }
        cursor = here;
        after = row.key;
      }
      if (rows.length < page) break;
    }
    day = nextDay(day);
  }

  const report: ExportReport = {
    read, skipped, drafts, unknown, dropped: dropped + guard.dropped, games: [], heldReleased: heldReleased.sort(), probes: probes.length, auto: [], sessions, exports: state.exports, cursor, unsettled, more, wrote: [], problems,
    live: null,
  };
  const exportNo = state.exports + 1;
  const nextState: ExportState = { v: 1, cursor: publicCursor(cursor), exports: exportNo, lastExportAt: isoDay(opts.now) };
  const writeState = async () => {
    await fs.write(`${dir}/state.json`, stableJson(nextState));
    report.exports = nextState.exports;
    report.wrote.push("state.json");
  };
  const forgetHeld = async () => {
    for (const game of [...spent].sort()) await pending.remove(game);
  };
  if (read + skipped + probes.length + heldReleased.length === 0) {
    await forgetHeld();
    if (stateBad) {
      nextState.exports = state.exports;
      await writeState();
    }
    return report;
  }

  const epochs: EpochMap = dict();
  const epochsOf = async (game: string) => (epochs[game] ??= opts.epochs ? [...(await opts.epochs(game))].sort((a, b) => a - b) : ONE_EPOCH);
  report.games = [...touched].sort();
  for (const game of [...autoTouched].sort()) {
    const vers = Object.values(opened.get(game)!.acc.auto ?? {});
    report.auto.push({
      game,
      batches: vers.reduce((n, v) => n + v.batches, 0),
      sessions: vers.reduce((n, v) => n + v.began, 0),
      won: vers.reduce((n, v) => n + v.won, 0),
      stages: new Set(vers.flatMap((v) => Object.keys(v.stages))).size,
    });
  }

  const out = new Map<string, string>();
  for (const game of report.games) {
    const { acc, releases } = opened.get(game)!;
    const eps = await epochsOf(game);
    const av = autoView(acc, eps);
    const shown = humanView(acc, eps) ?? av;
    if (shown) {
      const closed = await closedOf(game, shown.version);
      const autoClosed = av ? await closedOf(game, av.version) : null;
      out.set(`games/${game}.json`, stableJson(summarizeGame(acc, opts.now, publicCursor(cursor), eps, { closed, autoClosed, releases: releases + 1 })));
    }
    const items = played.get(game);
    if (!items) continue;
    const before = await readStored(fs, `${dir}/traces/${game}.json`, parseGameTraces, problems);
    const traces = mergeGameTraces(before, items, { game, day: isoDay(opts.now), epochs: eps });
    if (traces && traces !== before) out.set(`traces/${game}.json`, stableJson(traces, TRACE_LINE));
  }
  if (probes.length) {
    const before = await readStored(fs, `${dir}/probe.json`, parseProbeFile, problems);
    const file = mergeProbes(before, probes, isoDay(opts.now));
    if (file && file !== before) out.set("probe.json", stableJson(file, TRACE_LINE));
  }
  if (report.games.length) {
    const accs: GameAcc[] = [];
    const candidates = report.games.map((game) => opened.get(game)!.acc);
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      if (!touched.has(game)) candidates.push((await fileOf(game))!.acc);
    }
    for (const acc of candidates) {
      const view = humanView(acc, await epochsOf(acc.game));
      if (view && humanAtFloor(view.v)) accs.push(acc);
    }
    accs.sort((a, b) => (a.game < b.game ? -1 : 1));
    const pooled: GameAcc[] = [];
    for (const acc of accs) if (!opts.pooled || (await opts.pooled(acc.game))) pooled.push(acc);

    const baselines: Baselines = dict();
    if (opts.baselines) {
      for (const acc of accs) {
        for (const version of humanView(acc, epochs[acc.game])!.versions) {
          const b = await opts.baselines(acc.game, version);
          if (b) {
            baselines[baselineKey(acc.game, version)] = b;
            break;
          }
        }
      }
    }
    const lessons = buildLessons(pooled, baselines, opts.now, epochs);
    const index = buildIndex(accs, opts.now, epochs);
    const calibration = buildCalibration(pooled, baselines, opts.now, { stepKind: opts.stepKind, baseline: opts.baselineKind, epochs });
    const robots = candidates.filter((acc) => autoSessions(acc) > 0);
    if (robots.length) {
      const automatedLeftOut = { sessions: robots.reduce((n, acc) => n + autoSessions(acc), 0), games: robots.length };
      lessons.automatedLeftOut = automatedLeftOut;
      index.automatedLeftOut = automatedLeftOut;
      calibration.automatedLeftOut = automatedLeftOut;
    }
    out.set("index.json", stableJson(index));
    out.set("lessons.json", stableJson(lessons));
    out.set("LESSONS.md", lessonsMarkdown(lessons));
    out.set("calibration.json", stableJson(calibration));
    report.live = { lessons, calibration, index };
  }

  await cursorStore.save({ v: 1, exports: exportNo, cursor, prev: start });
  for (const [rel, text] of out) {
    await fs.write(`${dir}/${rel}`, text);
    report.wrote.push(rel);
  }
  await forgetHeld();
  await sessionStore.save(guard.toJSON());
  await writeState();
  return report;
}

export function memoryFs(files: Map<string, string> = new Map()): ExportFs & { files: Map<string, string> } {
  return {
    files,
    async read(p) {
      return files.get(p) ?? null;
    },
    async write(p, text) {
      files.set(p, text);
    },
    async remove(p) {
      files.delete(p);
    },
    async list(p) {
      const prefix = `${p.replace(/\/+$/, "")}/`;
      return [...files.keys()].filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/")).map((k) => k.slice(prefix.length));
    },
  };
}
