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
 */
import { TELEMETRY_LIMITS, TelemetryBatch, parseGameSummary } from "@gen/spec";
import { beganSessions, canonical, foldBatch, isGameAcc, newGameAcc, type GameAcc } from "./acc";
import type { Baseline, Baselines } from "./baseline";
import { baselineKey } from "./baseline";
import { buildCalibration, type CalibrationOptions } from "./calibration";
import { buildIndex } from "./catalog";
import { buildLessons, lessonsMarkdown } from "./lessons";
import { latestVersion, summarizeGame, type ExportCursor } from "./summary";
import { isoTime, stableJson } from "./util";

/** Raw batches of one UTC day in arrival order after a key (exclusive). The server's Storage.listTelemetry has this shape. */
export type RawSource = (
  day: string,
  afterKey: string | null,
  limit: number,
) => Promise<{ day: string; key: string; receivedAt: number; batch: TelemetryBatch }[]>;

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
 * TELEMETRY_LIMITS.minSessionsForPositions sessions that began play), which must not appear in
 * any committed file. A save replaces the whole entry, so repeating one is safe. Production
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
  dir: string;
  now: number;
  /** Batches received this recently are left for the next run (default two minutes). */
  settleMs?: number;
  /** The bot's numbers for a game version, if known (the calibration's and lessons' bot side). */
  baselines?: (game: string, version: number) => Promise<Baseline | null>;
  stepKind?: CalibrationOptions["stepKind"];
  /** Page size of the source (default 500). */
  pageSize?: number;
  fs?: ExportFs;
  /** Where games under the floor are kept (default: files in `dir/pending/`, for tests and local use). */
  pending?: PendingStore;
}

export interface ExportReport {
  /** Batches folded, and batches skipped because they did not parse or their game file had already seen them. */
  read: number;
  skipped: number;
  /** Games whose file was rewritten, sorted. */
  games: string[];
  /** Games with new batches still under the floor, kept in the pending store only, sorted. */
  pending: string[];
  /** New sessions (first batches) among the batches read. */
  sessions: number;
  cursor: ExportCursor | null;
  /** True when the walk stopped at a batch inside the settle window. */
  unsettled: boolean;
  /** Files written, relative to `dir`; empty when there was nothing new. */
  wrote: string[];
  /** Plain notes on files that could not be read and were started over. */
  problems: string[];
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
  if (s && isGameAcc(s.acc, game)) return { acc: structuredClone(s.acc), seen: s.cursor ?? null, fromFile: true };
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
  const { seen, ...rest } = structuredClone(acc);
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

  /* walk the days */
  const today = utcDay(opts.now);
  let day = start?.day ?? utcDay(opts.now - TELEMETRY_LIMITS.retentionDays * DAY_MS);
  let cursor = start;
  let read = 0;
  let skipped = 0;
  let sessions = 0;
  let unsettled = false;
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
        if (!parsed.success) {
          skipped++;
        } else {
          const l = await readGame(parsed.data.g);
          if (l.seen && !cursorAfter(here, l.seen)) {
            skipped++;
          } else {
            foldBatch(l.acc, parsed.data);
            touched.add(parsed.data.g);
            read++;
            if (parsed.data.seq === 0) sessions++;
          }
        }
        cursor = here;
        after = row.key;
      }
      if (rows.length < page) break;
    }
    day = nextDay(day);
  }

  // A game appears in the committed files only from the floor on; under it, it stays private.
  const promoted = [...touched].filter((g) => beganSessions(loaded.get(g)!.acc) >= floor).sort();
  const held = [...touched].filter((g) => !promoted.includes(g)).sort();
  const report: ExportReport = {
    read, skipped, games: promoted, pending: held, sessions, cursor, unsettled, wrote: [], problems,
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
  const out = new Map<string, string>();
  for (const game of promoted) {
    out.set(`games/${game}.json`, stableJson(summarizeGame(loaded.get(game)!.acc, opts.now, cursor)));
  }
  if (promoted.length) {
    const accs: GameAcc[] = [];
    for (const f of gameFiles) {
      const game = GAME_FILE.exec(f)![1]!;
      if (!touched.has(game)) {
        const l = await readGame(game);
        if (Object.keys(l.acc.versions).length && beganSessions(l.acc) >= floor) accs.push(l.acc);
      }
    }
    for (const game of promoted) accs.push(loaded.get(game)!.acc);
    accs.sort((a, b) => (a.game < b.game ? -1 : 1));

    const baselines: Baselines = {};
    if (opts.baselines) {
      for (const acc of accs) {
        const latest = latestVersion(acc);
        if (!latest) continue;
        const b = await opts.baselines(acc.game, latest[0]);
        if (b) baselines[baselineKey(acc.game, latest[0])] = b;
      }
    }
    const lessons = buildLessons(accs, baselines, opts.now);
    out.set("index.json", stableJson(buildIndex(accs, opts.now)));
    out.set("lessons.json", stableJson(lessons));
    out.set("LESSONS.md", lessonsMarkdown(lessons));
    out.set("calibration.json", stableJson(buildCalibration(accs, baselines, opts.now, { stepKind: opts.stepKind })));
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
  for (const game of promoted) if (!loaded.get(game)!.fromFile) await pending.remove(game);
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
