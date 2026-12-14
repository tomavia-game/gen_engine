/**
 * The export run: raw batches after the cursor, folded into each game's accumulator, and
 * every file under `telemetry/` derived again. This is the file layer; the only module of the
 * aggregator that touches a disk (through `ExportFs`, Node's by default).
 *
 * Exactly once: the cursor (day and the last sort key read) moves only over batches that
 * were folded or rejected, never past a batch younger than the settle window, and is written
 * last, after every game file. A run that throws before writing has written nothing (all
 * files are made in memory first). One that fails while writing leaves the old state.json,
 * so the next run reads the same batches again; each game file records the cursor it was
 * written at, and batches a game file has already seen are skipped, so none counts twice.
 * The same record lets a lost or corrupted state.json be rebuilt from the game files.
 *
 * Closed sets: every batch is sanitised against the closed set of its game version (taken from
 * the stored bundle by the caller, closed.ts) before it is folded; a batch whose version has
 * none (bundle missing, game deleted) is skipped, and so is every batch of an unpublished draft
 * (version 0). No client string reaches a written file.
 */
import {
  TELEMETRY_LIMITS, TelemetryBatch, parseGameSummary, type Calibration, type Lessons, type TelemetryIndex,
} from "@gen/spec";
import { autoSessions, beganSessions, canonical, foldBatch, isGameAcc, loadAcc, newGameAcc, peopleOf, type GameAcc } from "./acc";
import type { Baseline, Baselines } from "./baseline";
import { baselineKey } from "./baseline";
import { buildCalibration, type CalibrationOptions } from "./calibration";
import { buildIndex } from "./catalog";
import { sanitizeBatch, type ClosedSet } from "./closed";
import { SessionGuard } from "./session";
import { ONE_EPOCH, autoView, humanView, type EpochMap } from "./epoch";
import { buildLessons, lessonsMarkdown } from "./lessons";
import { humanAtFloor, summarizeGame, type ExportCursor } from "./summary";
import { dict, isoTime, stableJson } from "./util";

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
}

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
  /** Games whose file was rewritten, sorted. */
  games: string[];
  /** Games with new batches still under the floor, kept in the pending store only, sorted. */
  pending: string[];
  /**
   * Automated play of every game this run touched, as totals over its versions: counts only, so
   * a scripted run can be checked end to end while the game is still under the floor. Automated
   * sessions are not people, which is why these may be printed where people's small counts may not.
   */
  auto: Array<{ game: string; batches: number; sessions: number; won: number; stages: number }>;
  /** New sessions (first batches) among the batches read. */
  sessions: number;
  cursor: ExportCursor | null;
  /** True when the walk stopped at a batch inside the settle window. */
  unsettled: boolean;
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
  acc: GameAcc;
  /** Read from its file in `dir/games/` (else from the pending store, or new). */
  fromFile: boolean;
  /** The cursor the file was written at: batches at or before it are already in `acc`. */
  seen: ExportCursor | null;
  /** People's versions came from the pending store beside a file (people's play under the floor). */
  heldHuman?: boolean;
}

/** A game file's accumulator, or a fresh one with a note when the file is unreadable. */
function loadGame(text: string | null, game: string, problems: string[]): Loaded {
  if (text === null) return { acc: newGameAcc(game), seen: null, fromFile: false };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const s = parseGameSummary(raw);
  if (s && isGameAcc(s.acc, game)) return { acc: loadAcc(s.acc), seen: s.cursor ?? null, fromFile: true };
  problems.push(`games/${game}.json could not be read; the game's numbers start over from this run.`);
  return { acc: newGameAcc(game), seen: null, fromFile: true };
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

async function loadPending(pending: PendingStore, game: string, problems: string[]): Promise<Loaded> {
  let acc: GameAcc | null = null;
  try {
    acc = await pending.load(game);
  } catch {
    acc = null;
    problems.push(`The held-back numbers of ${game} could not be read; they start over from this run.`);
  }
  if (acc === null) return { acc: newGameAcc(game), seen: null, fromFile: false };
  if (!isGameAcc(acc, game)) {
    problems.push(`The held-back numbers of ${game} could not be read; they start over from this run.`);
    return { acc: newGameAcc(game), seen: null, fromFile: false };
  }
  const { seen, ...rest } = loadAcc(acc);
  return { acc: rest, seen: seen ?? null, fromFile: false };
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

export async function runExport(opts: ExportOptions): Promise<ExportReport> {
  const fs = opts.fs ?? (await nodeFs());
  const dir = opts.dir.replace(/\/+$/, "");
  const settle = opts.settleMs ?? SETTLE_MS;
  const page = opts.pageSize ?? 500;
  const problems: string[] = [];
  const pending = opts.pending ?? filePending(fs, dir);
  const sessionStore: SessionStateStore = opts.sessions ?? {
    load: async () => {
      const text = await fs.read(`${dir}/pending/sessions.json`);
      return text === null ? null : (JSON.parse(text) as unknown);
    },
    save: (state) => fs.write(`${dir}/pending/sessions.json`, stableJson(state)),
  };
  const floor = TELEMETRY_LIMITS.minSessionsForPositions;

  /* where to start */
  const gameFiles = (await fs.list(`${dir}/games`)).filter((f) => GAME_FILE.test(f)).sort();
  const loaded = new Map<string, Loaded>();
  const fileText = new Map<string, string | null>();
  const readGame = async (game: string): Promise<Loaded> => {
    let l = loaded.get(game);
    if (!l) {
      const text = fileText.has(game) ? fileText.get(game)! : await fs.read(`${dir}/games/${game}.json`);
      l = text === null ? await loadPending(pending, game, problems) : loadGame(text, game, problems);
      if (text !== null && Object.keys(l.acc.versions).length === 0) {
        // A file written with people's play held back: those versions wait in the pending store,
        // saved at the same cursor as the file.
        const held = await loadPending(pending, game, problems);
        if (Object.keys(held.acc.versions).length > 0) {
          l.acc.versions = held.acc.versions;
          l.heldHuman = true;
        }
      }
      loaded.set(game, l);
    }
    return l;
  };
  let state = parseState(await fs.read(`${dir}/state.json`));
  const stateBad = state === "bad";
  if (state === "bad" || state === null) {
    // Recover the cursor from the game files, so a lost state never folds a batch twice.
    let cursor: ExportCursor | null = null;
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      const text = await fs.read(`${dir}/games/${f}`);
      fileText.set(game, text);
      const l = await readGame(game);
      if (l.seen && cursorAfter(l.seen, cursor)) cursor = l.seen;
    }
    if (state === "bad") problems.push(`state.json could not be read; reading again from ${cursor ? `${cursor.day} ${cursor.key}` : "the oldest raw data kept"}.`);
    state = { v: 1, cursor, exports: 0, lastExportAt: null };
  }
  const start = state.cursor;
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
  let unsettled = false;
  const closedCache = new Map<string, Promise<ClosedSet | null>>();
  const closedOf = (game: string, version: number) => {
    const key = `${game}@${version}`;
    let c = closedCache.get(key);
    if (!c) closedCache.set(key, (c = opts.closed(game, version)));
    return c;
  };
  const touched = new Set<string>();
  walk: while (day <= today) {
    let after = start && start.day === day ? start.key : null;
    for (;;) {
      const rows = await opts.source(day, after, page);
      for (const row of rows) {
        if (row.receivedAt > opts.now - settle) {
          unsettled = true;
          break walk;
        }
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
          if (l.seen && !cursorAfter(here, l.seen)) {
            skipped++;
          } else {
            const clean = sanitizeBatch(parsed.data, closed);
            dropped += clean.dropped;
            // Per session: each first reach, first finish and boss attempt once (session.ts).
            const admitted = guard.admit(clean.batch, row.receivedAt);
            if (admitted) {
              foldBatch(l.acc, admitted, { newSender: row.newSender === true });
              touched.add(parsed.data.g);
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

  // A game appears in the committed files only from the floor on (people's sessions and
  // people over every version, or automated sessions for a file that proves the export); under
  // it, it stays private. Counted over every version, so a file once written stays.
  const people = (acc: GameAcc) => Object.values(acc.versions).reduce((n, v) => n + peopleOf(v), 0);
  const atFloor = (acc: GameAcc) =>
    (beganSessions(acc) >= floor && people(acc) >= TELEMETRY_LIMITS.minPeopleForGame) || autoSessions(acc) >= floor;
  // People's play in the file only when its latest epoch is over both floors (humanAtFloor);
  // otherwise the file's people's sections are empty and the versions stay in the pending store.
  const withheld = new Set<string>();
  const promoted = [...touched].filter((g) => atFloor(loaded.get(g)!.acc)).sort();
  const held = [...touched].filter((g) => !promoted.includes(g)).sort();
  const auto = [...touched].sort().flatMap((game) => {
    const vers = Object.values(loaded.get(game)!.acc.auto ?? {});
    if (vers.length === 0) return [];
    const stages = new Set(vers.flatMap((v) => Object.keys(v.stages)));
    return [{
      game,
      batches: vers.reduce((n, v) => n + v.batches, 0),
      sessions: vers.reduce((n, v) => n + v.began, 0),
      won: vers.reduce((n, v) => n + v.won, 0),
      stages: stages.size,
    }];
  });
  const report: ExportReport = {
    read, skipped, drafts, unknown, dropped: dropped + guard.dropped, games: promoted, pending: held, auto, sessions, cursor, unsettled, wrote: [], problems,
    live: null,
  };
  const nextState: ExportState = { v: 1, cursor, exports: state.exports + 1, lastExportAt: isoTime(opts.now) };
  const writeState = async () => {
    await fs.write(`${dir}/state.json`, stableJson(nextState));
    report.wrote.push("state.json");
  };
  if (read + skipped === 0) {
    // Nothing new: write nothing, so the workflow makes no commit; only a rebuilt state is saved.
    if (stateBad) await writeState();
    return report;
  }

  /* every file in memory first */
  const epochs: EpochMap = dict();
  const epochsOf = async (game: string) => (epochs[game] ??= opts.epochs ? [...(await opts.epochs(game))].sort((a, b) => a - b) : ONE_EPOCH);
  const out = new Map<string, string>();
  for (const game of promoted) {
    const acc = loaded.get(game)!.acc;
    const hv = humanView(acc, await epochsOf(game));
    if (hv && !humanAtFloor(hv.v)) withheld.add(game);
    // The missions section lists the missions of the version the file describes (people's, else automated).
    const shown = (withheld.has(game) ? null : hv) ?? autoView(acc, await epochsOf(game)) ?? hv;
    const closed = shown ? await closedOf(game, shown.version) : null;
    out.set(`games/${game}.json`, stableJson(summarizeGame(acc, opts.now, cursor, await epochsOf(game), { withholdHuman: withheld.has(game), closed })));
  }
  if (promoted.length) {
    // People's play only, and only games with the floor of people's sessions in their latest epoch.
    const accs: GameAcc[] = [];
    const candidates: GameAcc[] = [];
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      if (!touched.has(game)) candidates.push((await readGame(game)).acc);
    }
    for (const game of promoted) candidates.push(loaded.get(game)!.acc);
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
    out.set("index.json", stableJson(index));
    out.set("lessons.json", stableJson(lessons));
    out.set("LESSONS.md", lessonsMarkdown(lessons));
    out.set("calibration.json", stableJson(calibration));
    report.live = { lessons, calibration, index };
  }

  /* then the disk and the pending store, state last */
  for (const [rel, text] of out) {
    await fs.write(`${dir}/${rel}`, text);
    report.wrote.push(rel);
  }
  for (const game of held) {
    await pending.save(game, { ...loaded.get(game)!.acc, seen: cursor });
    // An unreadable game file that started over under the floor goes; the pending entry replaces it.
    if (loaded.get(game)!.fromFile) {
      await fs.remove(`${dir}/games/${game}.json`);
      report.wrote.push(`games/${game}.json (removed)`);
    }
  }
  for (const game of promoted) {
    const l = loaded.get(game)!;
    if (withheld.has(game)) await pending.save(game, { v: l.acc.v, game, versions: l.acc.versions, seen: cursor });
    else if (!l.fromFile || l.heldHuman) await pending.remove(game);
  }
  // Before state.json, like the pending store: a run that fails after this reads the same
  // batches again, and the game files' cursors skip them before they reach the guard.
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
