/**
 * The export run: raw batches after the cursor, folded into each game's accumulator, and
 * every file under `telemetry/` derived again. This is the file layer; the only module of the
 * aggregator that touches a disk (through `ExportFs`, Node's by default).
 *
 * Exactly once: the export's exact position (day and last sort key read) is private (the key
 * holds the minute a batch arrived, which would date a play); the committed state.json names the
 * day and the run's number. The private position is saved, with that number, before any file
 * is written, so the next run can tell a pushed run (go on after it) from one whose push failed
 * (make it again from where it started): startCursor. It never moves past a batch younger than
 * the settle window. A run that throws before writing has written nothing (all files are made
 * in memory first).
 *
 * Releases: new play is folded into a game's held accumulator in the private store, and a
 * version's play joins the committed file only in groups of at least the floor of new people
 * (address-days; see runExport), so successive versions of a file differ by a group, not by one
 * session.
 *
 * Closed sets: every batch is sanitised against the closed set of its game version (taken from
 * the stored bundle by the caller, closed.ts) before it is folded; a batch whose version has
 * none (bundle missing, game deleted) is skipped, and so is every batch of an unpublished draft
 * (version 0). No client string reaches a written file.
 */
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

/**
 * Raw batches of one UTC day in arrival order after a key (exclusive). The server's
 * Storage.listTelemetry has this shape. `newSender` is the route's one anonymous bit: the
 * first session of its sender for this game that day (counts people).
 */
export type RawSource = (
  day: string,
  afterKey: string | null,
  limit: number,
) => Promise<{ day: string; key: string; receivedAt: number; batch: TelemetryBatch; newSender?: boolean }[]>;

/** The few file operations the export needs; paths are joined with "/". */
export interface ExportFs {
  /** The file's text, or null when it does not exist. */
  read(path: string): Promise<string | null>;
  /** Writes the whole file (creating folders), replacing it atomically where the platform allows. */
  write(path: string, text: string): Promise<void>;
  /** File names in a folder, or [] when it does not exist. */
  list(path: string): Promise<string[]>;
  /** Deletes a file; nothing when it does not exist. */
  remove(path: string): Promise<void>;
}

/**
 * Private storage for the accumulators of games under the floor (fewer than
 * TELEMETRY_LIMITS.minSessionsForPositions sessions that began play, or fewer than
 * minPeopleForGame people), which must not appear in any committed file. A game whose file
 * exists for its automated play while people's play is under the floor keeps only its people's
 * versions here (no `auto`). A save replaces the whole entry, so repeating one is safe. Production
 * backs it with the private table; without one, runExport keeps them in `dir/pending/`, which
 * is for tests and local use only (that folder must never be committed).
 */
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
  /**
   * The closed set of a game version, from its stored bundle (`closedSetFromSpec`), or null when
   * there is none (the bundle is missing, the game was deleted): that version's batches are
   * skipped. Called at most once per (game, version) in a run.
   */
  closed: (game: string, version: number) => Promise<ClosedSet | null>;
  /**
   * The versions of a game that begin a content epoch, ascending: a publish whose reason is not
   * a controls save begins one. Default [1]: every version is one epoch.
   */
  epochs?: (game: string) => Promise<readonly number[]>;
  dir: string;
  now: number;
  /** Batches received this recently are left for the next run (default two minutes). */
  settleMs?: number;
  /** The bot's numbers for a game version, if known (the calibration's and lessons' bot side). */
  baselines?: (game: string, version: number) => Promise<Baseline | null>;
  stepKind?: CalibrationOptions["stepKind"];
  /** What the bot side of the calibration's ratios is (default "profile"). */
  baselineKind?: CalibrationOptions["baseline"];
  /** Page size of the source (default 500). */
  pageSize?: number;
  fs?: ExportFs;
  /** Where games under the floor are kept (default: files in `dir/pending/`, for tests and local use). */
  pending?: PendingStore;
  /**
   * Where the per-session guard's state (session.ts) is kept between runs, since a session can
   * straddle two runs. It holds session ids, so it is private like the pending store. Default:
   * `dir/pending/sessions.json` through `fs` (that folder is never committed).
   */
  sessions?: SessionStateStore;
  /**
   * Where the exact position of the export is kept (default `dir/pending/cursor.json` through
   * `fs`). The committed files name only the day: the key holds the minute the last batch arrived.
   */
  cursorStore?: CursorStore;
  /** Raw rows one run reads at most (default MAX_ROWS); the next run goes on from there. */
  maxRows?: number;
  /** A person's decision after a PositionMismatch: go on from the day after the committed one. */
  resume?: "next-day";
}

/** The export's exact position, private: after export number `exports` it stood at `cursor`, before it at `prev`. */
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

/**
 * Rows per run by default: more than the route lets in on one day (TELEMETRY_MAX_BATCHES_PER_DAY,
 * 20,000), so a daily run keeps up, and few enough to finish well inside the workflow's time limit.
 */
export const MAX_ROWS = 25_000;

/** Private storage for the SessionGuard's state (session ids inside: never a committed file). */
export interface SessionStateStore {
  load(): Promise<unknown | null>;
  save(state: unknown): Promise<void>;
}

export interface ExportReport {
  /** Batches folded, and batches skipped because they did not parse, were of a draft or an unknown version, or their game file had already seen them. */
  read: number;
  skipped: number;
  /** Of the skipped: batches of unpublished drafts (version 0), and of versions without a closed set. */
  drafts: number;
  unknown: number;
  /**
   * Events dropped by the closed-set check because they named something the game does not have,
   * and by the per-session guard (a repeated batch number, a first reach or finish the session
   * already sent, a per-session cap).
   */
  dropped: number;
  /** Games whose file was written (a release), sorted. */
  games: string[];
  /**
   * Touched games that still hold play in the private store after the run, sorted: under the
   * floor, or with a version short of the floor of new address-days (or automated sessions)
   * since its last release. A game can be in `games` and here: one version released, another held.
   */
  pending: string[];
  /**
   * Automated play of every game that got automated batches in this run, as totals over its
   * versions (released and held): counts only, so a scripted run can be checked end to end while
   * the game is still under the floor. A game with only people's batches in the run is not
   * listed, so the list says nothing about people's play.
   */
  auto: Array<{ game: string; batches: number; sessions: number; won: number; stages: number }>;
  /** New sessions (first batches) among the batches read. */
  sessions: number;
  /** The run's number as state.json carries it after the run (unchanged when nothing was new). */
  exports: number;
  /** The exact position after the run. Private: a committed file or a log line gets `publicCursor` of it. */
  cursor: ExportCursor | null;
  /** True when the walk stopped at a batch inside the settle window. */
  unsettled: boolean;
  /** True when the walk stopped at the run's row budget with rows left to read. */
  more: boolean;
  /** Files written, relative to `dir`; empty when there was nothing new. */
  wrote: string[];
  /** Plain notes on files that could not be read and were started over. */
  problems: string[];
  /**
   * The index, lessons and calibration exactly as written, so the caller can store a copy where
   * the running server reads it; null when they were not written (nothing changed).
   */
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

/** Cursor order: by day, then by key (keys sort in arrival order within a day). */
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
  /** What the game's committed file holds (released play); empty with no file. */
  pub: GameAcc;
  hasFile: boolean;
  /** The file exists and could not be read. */
  fileBad: boolean;
  /** The file's release count (0 with no file). */
  releases: number;
  /** Play that waits in the private store: under the floor, or fewer than the floor of new people since the file was written. */
  held: GameAcc;
  /** The exact cursor the held play was saved at: batches at or before it are already in it. */
  heldSeen: ExportCursor | null;
}

/** A game file's released accumulator and release count; `bad` when the file is unreadable. */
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

/** What a committed file may say about how far the export read: the day, never the key (it holds the arrival minute). */
export function publicCursor(c: ExportCursor | null): ExportCursor | null {
  return c ? { day: c.day, key: "" } : null;
}

function parsePrivateCursor(value: unknown): PrivateCursor | null {
  const x = value as Partial<PrivateCursor> | null;
  const ok = (c: unknown) => c === null || (!!c && typeof (c as ExportCursor).day === "string" && typeof (c as ExportCursor).key === "string");
  return x && typeof x === "object" && x.v === 1 && typeof x.exports === "number" && ok(x.cursor) && ok(x.prev) ? (x as PrivateCursor) : null;
}

/** Thrown before anything is read when the private position and state.json disagree; a person decides. */
export class PositionMismatch extends Error {}

/**
 * Where a run starts reading, from the committed state (which names only a day) and the private
 * position. The private position is saved before a run's files are committed, with the run's
 * number and where the run started: when the committed state carries that number the run's
 * files were pushed and reading goes on after it; when the committed state is one behind, the
 * push failed and the run is made again from where it started (however often: the position
 * never moves forward twice on work that was not pushed).
 *
 * Anything else means the two were not written by the same history (a restored table, a
 * reverted commit, a deleted state.json): the run stops with PositionMismatch and reads nothing,
 * unless `resume` is "next-day", a person's decision to go on from the day after the committed
 * one (what arrived later on that day is then not counted; nothing is counted twice).
 */
export function startCursor(state: ExportState, priv: PrivateCursor | null, resume?: "next-day"): ExportCursor | null {
  if (priv && priv.exports === state.exports) return priv.cursor;
  if (priv && priv.exports === state.exports + 1) return priv.prev;
  // Nothing private yet: a first run, or a state written before the exact position became private (it still carries the key).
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

  /* where to start */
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
        // The file moved on without the held entry being rewritten: a run released some of it and
        // its private writes were lost. What of the entry went into the file cannot be known, so
        // all of the game's held play is dropped, the versions that were not released included:
        // nothing is counted twice and nothing held is published, and that play is lost.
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
    // An unreadable state.json: the private position is taken as pushed and reading goes on after
    // it, so a damaged file never folds a batch twice.
    problems.push(`state.json could not be read; reading again from ${priv?.cursor ? `the export's private position (${priv.cursor.day})` : "the oldest raw data kept"}.`);
    state = priv ? { v: 1, cursor: publicCursor(priv.cursor), exports: priv.exports, lastExportAt: null } : { v: 1, cursor: null, exports: 0, lastExportAt: null };
  } else if (state === null) {
    // No state.json: export 0. Beside a private position of export 1 that run was never
    // committed and is made again; beside a later one startCursor stops the run.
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

  /* walk the days */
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
    // An empty key is a position at the start of a day, not a key to read after.
    let after = start && start.day === day && start.key !== "" ? start.key : null;
    for (;;) {
      const rows = await opts.source(day, after, page);
      for (const row of rows) {
        if (row.receivedAt > opts.now - settle) {
          unsettled = true;
          break walk;
        }
        if (rowsSeen >= maxRows) {
          // The budget of one run: stop here with the cursor on the last row read, so a backlog
          // larger than one run can read is worked off over several runs instead of timing out.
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
          // Sessions on games that are not published are never exported.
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
            // Per session: each first reach, first finish and boss attempt once (session.ts).
            const admitted = guard.admit(clean.batch, row.receivedAt);
            if (admitted) {
              // Into the held play first; whether it reaches the file is decided below.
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
    // Nothing new: write nothing, so the workflow makes no commit; only a rebuilt state is saved.
    if (stateBad) {
      nextState.exports = state.exports;
      await writeState();
    }
    return report;
  }

  /*
   * What is released. A game's file is the play released so far; new play waits in the private
   * store and joins the file only in groups, counted per version of the game (the file carries
   * each version's accumulator, so a group counted over the whole game would let one play on
   * another version ride along): a version's held people's play when that version has at least
   * the floor of new people and sessions since it was last released (humanAtFloor), its held
   * automated play from the floor of new automated sessions. Everything else stays held, for as
   * long as it takes. A game with no such group yet has no file at all.
   *
   * What a "person" is here: a sender address on a UTC day (VerAcc.people). So a group is at
   * least three address-days, not three proven people: one person on three days, or on three
   * networks, makes a group alone. Nothing that links a person across days is kept, which is
   * the reason this cannot be tighter.
   */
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
    // The ready versions join the file; every other held version stays held.
    const join = newGameAcc(game);
    const rest = newGameAcc(game);
    for (const [ver, v] of Object.entries(l.held.versions)) (humanReady.includes(ver) ? join : rest).versions[ver] = v;
    for (const [ver, v] of Object.entries(l.held.auto ?? {})) ((autoReady.includes(ver) ? join : rest).auto ??= dict())[ver] = v;
    const acc = mergeAcc(copy(l.pub), join);
    const left = Object.keys(rest.versions).length > 0 || Object.keys(rest.auto ?? {}).length > 0;
    released.set(game, { acc, releases: l.releases + 1, rest: left ? rest : null });
  }
  report.games = [...released.keys()];
  // Every touched game that still holds play after the run, also one that released another version.
  report.pending = [...touched].filter((g) => !released.has(g) || released.get(g)!.rest !== null).sort();

  /* every file in memory first */
  const out = new Map<string, string>();
  for (const [game, r] of released) {
    const eps = await epochsOf(game);
    const av = autoView(r.acc, eps);
    // The missions sections list the missions of the versions they describe: people's (else the
    // automated one), and for the automated section the version the automated sessions played.
    const shown = humanView(r.acc, eps) ?? av;
    const closed = shown ? await closedOf(game, shown.version) : null;
    const autoClosed = av ? await closedOf(game, av.version) : null;
    out.set(`games/${game}.json`, stableJson(summarizeGame(r.acc, opts.now, publicCursor(cursor), eps, { closed, autoClosed, releases: r.releases })));
  }
  if (released.size) {
    // People's play only, and only games with the floor of people's sessions in their latest
    // epoch; every game's released play, whether or not this run touched it.
    const accs: GameAcc[] = [];
    const candidates: GameAcc[] = [];
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      if (!released.has(game)) candidates.push((await readGame(game)).pub);
    }
    for (const r of released.values()) candidates.push(r.acc);
    // Over the game floor (sessions and people): the index lists these with their confidence;
    // lessons and calibration take only the "ok" ones (playedGames in calibration.ts).
    for (const acc of candidates) {
      const view = humanView(acc, await epochsOf(acc.game));
      if (view && humanAtFloor(view.v)) accs.push(acc);
    }
    accs.sort((a, b) => (a.game < b.game ? -1 : 1));

    const baselines: Baselines = dict();
    if (opts.baselines) {
      for (const acc of accs) {
        // The newest version in the epoch that has a baseline.
        for (const version of humanView(acc, epochs[acc.game])!.versions) {
          const b = await opts.baselines(acc.game, version);
          if (b) {
            baselines[baselineKey(acc.game, version)] = b;
            break;
          }
        }
      }
    }
    const lessons = buildLessons(accs, baselines, opts.now, epochs);
    const index = buildIndex(accs, opts.now, epochs);
    const calibration = buildCalibration(accs, baselines, opts.now, { stepKind: opts.stepKind, baseline: opts.baselineKind, epochs });
    // Released automated play of every game with a file, stated in each aggregate file as left
    // out: none of their numbers comes from it.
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

  /*
   * The private position first: it must be stored before the files can be committed, so the
   * next run knows whether this one was pushed (startCursor). Then the disk and the private
   * stores, state last.
   */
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
      // An unreadable game file with nothing to release goes; the held play stands in for it.
      if (l.fileBad) {
        await fs.remove(`${dir}/games/${game}.json`);
        report.wrote.push(`games/${game}.json (removed)`);
      }
    } else {
      // Also when nothing is left to hold: the entry then carries only the position and the
      // release it belongs to, so a run made again over the same batches does not fold them twice.
      await pending.save(game, { ...(r.rest ?? newGameAcc(game)), seen: cursor, base: r.releases });
    }
  }
  // Before state.json, like the pending store: a run that fails after this is made again from
  // the same position, and the held play's own cursors skip what it already holds.
  await sessionStore.save(guard.toJSON());
  await writeState();
  return report;
}

/** An in-memory ExportFs (tests, dry runs). */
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
