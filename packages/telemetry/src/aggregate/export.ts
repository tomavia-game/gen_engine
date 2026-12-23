import {
  TELEMETRY_LIMITS, TelemetryBatch, parseGameSummary, type Calibration, type Lessons, type TelemetryIndex,
} from "@gen/spec";
import { autoSessions, canonical, foldBatch, isGameAcc, loadAcc, mergeAcc, newGameAcc, type GameAcc } from "./acc";
import type { Baseline, Baselines } from "./baseline";
import { baselineKey } from "./baseline";
import { buildCalibration, type CalibrationOptions } from "./calibration";
import { buildIndex } from "./catalog";
import { sanitizeBatch, type ClosedSet } from "./closed";
import { SessionGuard } from "./session";
import { ONE_EPOCH, autoView, humanView, type EpochMap } from "./epoch";
import { buildLessons, lessonsMarkdown } from "./lessons";
import { humanAtFloor, summarizeGame, type ExportCursor } from "./summary";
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
  save(game: string, acc: GameAcc): Promise<void>;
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
  pending: string[];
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
const SETTLE_MS = 120_000;

export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function nextDay(day: string): string {
  return utcDay(Date.parse(`${day}T00:00:00Z`) + DAY_MS);
}

export function cursorAfter(a: ExportCursor, b: ExportCursor | null | undefined): boolean {
  if (!b) return true;
  return a.day !== b.day ? a.day > b.day : a.key > b.key;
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

interface Loaded {
  pub: GameAcc;
  hasFile: boolean;
  fileBad: boolean;
  releases: number;
  held: GameAcc;
  heldSeen: ExportCursor | null;
}

function loadGame(text: string, game: string): { acc: GameAcc; releases: number; bad: boolean } {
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
      return JSON.parse(text) as GameAcc;
    },
    save: (game, acc) => fs.write(path(game), stableJson(canonical(acc))),
    remove: (game) => fs.remove(path(game)),
  };
}

async function loadPending(pending: PendingStore, game: string, problems: string[]): Promise<{ acc: GameAcc; seen: ExportCursor | null; base: number; found: boolean }> {
  const fresh = { acc: newGameAcc(game), seen: null, base: 0, found: false };
  let acc: GameAcc | null = null;
  try {
    acc = await pending.load(game);
  } catch {
    problems.push(`The held-back numbers of ${game} could not be read; they start over from this run.`);
    return { ...fresh, found: true };
  }
  if (acc === null) return fresh;
  if (!isGameAcc(acc, game)) {
    problems.push(`The held-back numbers of ${game} could not be read; they start over from this run.`);
    return { ...fresh, found: true };
  }
  const { seen, base, ...rest } = loadAcc(acc);
  return { acc: rest, seen: seen ?? null, base: typeof base === "number" ? base : 0, found: true };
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
  const floor = TELEMETRY_LIMITS.minSessionsForPositions;

  const gameFiles = (await fs.list(`${dir}/games`)).filter((f) => GAME_FILE.test(f)).sort();
  const loaded = new Map<string, Loaded>();
  const readGame = async (game: string): Promise<Loaded> => {
    let l = loaded.get(game);
    if (!l) {
      const text = await fs.read(`${dir}/games/${game}.json`);
      const file = text === null ? null : loadGame(text, game);
      if (file?.bad) problems.push(`games/${game}.json could not be read; the game's numbers start over from this run.`);
      const p = await loadPending(pending, game, problems);
      let held = p.acc;
      let heldSeen = p.seen;
      if (file && !file.bad && p.found && p.base !== file.releases) {
        problems.push(`The held-back numbers of ${game} belong to an earlier release of its file; all of them are dropped, also of versions that were not released.`);
        held = newGameAcc(game);
        heldSeen = null;
      }
      l = {
        pub: file?.acc ?? newGameAcc(game), hasFile: file !== null, fileBad: file?.bad === true,
        releases: file && !file.bad ? file.releases : p.base, held, heldSeen,
      };
      loaded.set(game, l);
    }
    return l;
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
  const touched = new Set<string>();
  const autoTouched = new Set<string>();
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
          const l = await readGame(parsed.data.g);
          if (l.heldSeen && !cursorAfter(here, l.heldSeen)) {
            skipped++;
          } else {
            const clean = sanitizeBatch(parsed.data, closed);
            dropped += clean.dropped;
            const admitted = guard.admit(clean.batch, row.receivedAt);
            if (admitted) {
              foldBatch(l.held, admitted, { newSender: row.newSender === true });
              touched.add(parsed.data.g);
              if (parsed.data.auto) autoTouched.add(parsed.data.g);
              read++;
              if (parsed.data.seq === 0) sessions++;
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
    read, skipped, drafts, unknown, dropped: dropped + guard.dropped, games: [], pending: [], auto: [], sessions, exports: state.exports, cursor, unsettled, more, wrote: [], problems,
    live: null,
  };
  const exportNo = state.exports + 1;
  const nextState: ExportState = { v: 1, cursor: publicCursor(cursor), exports: exportNo, lastExportAt: isoDay(opts.now) };
  const writeState = async () => {
    await fs.write(`${dir}/state.json`, stableJson(nextState));
    report.exports = nextState.exports;
    report.wrote.push("state.json");
  };
  if (read + skipped === 0) {
    if (stateBad) {
      nextState.exports = state.exports;
      await writeState();
    }
    return report;
  }

  const epochs: EpochMap = dict();
  const epochsOf = async (game: string) => (epochs[game] ??= opts.epochs ? [...(await opts.epochs(game))].sort((a, b) => a - b) : ONE_EPOCH);
  const copy = (acc: GameAcc) => loadAcc(canonical(acc));
  const released = new Map<string, { acc: GameAcc; releases: number; rest: GameAcc | null }>();
  for (const game of [...touched].sort()) {
    const l = loaded.get(game)!;
    const humanReady = Object.keys(l.held.versions).filter((ver) => humanAtFloor(l.held.versions[ver]!));
    const autoReady = Object.keys(l.held.auto ?? {}).filter((ver) => l.held.auto![ver]!.began >= floor);
    if (autoTouched.has(game)) {
      const vers = [...Object.values(l.pub.auto ?? {}), ...Object.values(l.held.auto ?? {})];
      report.auto.push({
        game,
        batches: vers.reduce((n, v) => n + v.batches, 0),
        sessions: vers.reduce((n, v) => n + v.began, 0),
        won: vers.reduce((n, v) => n + v.won, 0),
        stages: new Set(vers.flatMap((v) => Object.keys(v.stages))).size,
      });
    }
    if (humanReady.length + autoReady.length === 0) continue;
    const join = newGameAcc(game);
    const rest = newGameAcc(game);
    for (const [ver, v] of Object.entries(l.held.versions)) (humanReady.includes(ver) ? join : rest).versions[ver] = v;
    for (const [ver, v] of Object.entries(l.held.auto ?? {})) ((autoReady.includes(ver) ? join : rest).auto ??= dict())[ver] = v;
    const acc = mergeAcc(copy(l.pub), join);
    const left = Object.keys(rest.versions).length > 0 || Object.keys(rest.auto ?? {}).length > 0;
    released.set(game, { acc, releases: l.releases + 1, rest: left ? rest : null });
  }
  report.games = [...released.keys()];
  report.pending = [...touched].filter((g) => !released.has(g) || released.get(g)!.rest !== null).sort();

  const out = new Map<string, string>();
  for (const [game, r] of released) {
    const eps = await epochsOf(game);
    const av = autoView(r.acc, eps);
    const shown = humanView(r.acc, eps) ?? av;
    const closed = shown ? await closedOf(game, shown.version) : null;
    const autoClosed = av ? await closedOf(game, av.version) : null;
    out.set(`games/${game}.json`, stableJson(summarizeGame(r.acc, opts.now, publicCursor(cursor), eps, { closed, autoClosed, releases: r.releases })));
  }
  if (released.size) {
    const accs: GameAcc[] = [];
    const candidates: GameAcc[] = [];
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      if (!released.has(game)) candidates.push((await readGame(game)).pub);
    }
    for (const r of released.values()) candidates.push(r.acc);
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
  for (const game of [...touched].sort()) {
    const l = loaded.get(game)!;
    const r = released.get(game);
    if (!r) {
      await pending.save(game, { ...l.held, seen: cursor, base: l.releases });
      if (l.fileBad) {
        await fs.remove(`${dir}/games/${game}.json`);
        report.wrote.push(`games/${game}.json (removed)`);
      }
    } else {
      await pending.save(game, { ...(r.rest ?? newGameAcc(game)), seen: cursor, base: r.releases });
    }
  }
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
