/**
 * One run of the telemetry export as scripts/telemetry-export.ts makes it: runExport wired to
 * the storage, what the run may write decided by `exportMode` (code review 3, m2), the live copy
 * stored when the files changed. Kept out of the script so a test can run it against a storage
 * that refuses writes.
 *
 * A writing run records its private writes (pending store, session guard, live copy) in the
 * order the export makes them (telemetryOutbox.ts). With `outbox` set it writes them to that
 * file for scripts/telemetry-export-commit.ts to apply after the files are pushed (code review
 * 5, finding 4); without it (local storage) it applies them itself once the files are written.
 * A dry run records nothing and writes no outbox.
 */
import { closedSetFromSpec, fitSessionState, publicCursor, runExport, type ExportReport, type GameAcc, type PrivateCursor } from "@gen/telemetry";
import type { Storage } from "./storage/types";
import {
  DRY_RUN_NOTICE,
  baselinesFromStorage,
  closedFromStorage,
  diskFs,
  dryRunPending,
  epochsFromStorage,
  overlayFs,
  type ExportFsLike,
  type ExportMode,
  type PendingStoreLike,
} from "./telemetryExport";
import { applyOutbox, loadGuardState, outboxText, pendingValue, recordingPrivate, type PrivateOutbox } from "./telemetryOutbox";

/**
 * A dry run's copy of the guard state, in its own pending/ folder. The hyphen keeps the name
 * apart from every game's file there (game ids are lower-case letters and digits).
 */
export const DRY_RUN_GUARD_FILE = "session-guard.json";
/** The guard state's budget (fitSessionState); the AWS adapter chunks it, so this bounds the export's memory and the read, not an item. */
export const SESSION_GUARD_MAX_BYTES = 2_000_000;

/**
 * The export's exact position (runExport's CursorStore), in the pending store under an id no
 * game can have (game ids are 8 to 32 characters). Unlike the rest of the private state it is
 * written by the export itself, before the files are committed: it carries the run's number,
 * and a position whose run was never pushed is not used (startCursor in @gen/telemetry).
 */
export const PRIVATE_CURSOR_ID = "cursor";
/** A dry run's copy of that position, in its own pending/ folder (hyphenated like the guard file). */
export const DRY_RUN_CURSOR_FILE = "cursor-private.json";
/** The pending id the permission probe deletes; no game can have it and nothing is ever stored under it. */
export const PROBE_ID = "probe";

/**
 * Makes, before anything is read or written, one harmless call of every kind a writing run and
 * its apply step make on the private table and have no other early use: a delete of a key that
 * cannot exist, and the guard's query. A refused permission then stops the run at its start with
 * a plain line, instead of after the files are pushed with the private state half applied.
 */
export async function probeExportPermissions(storage: Pick<Storage, "deleteTelemetryPending" | "getTelemetryGuard">): Promise<void> {
  const tried = async (what: string, call: () => Promise<unknown>) => {
    try {
      await call();
    } catch (err) {
      throw new Error(`the export may not ${what} on the private table (${(err as Error)?.name ?? "error"}); nothing was read or written`);
    }
  };
  await tried("delete an item", () => storage.deleteTelemetryPending(PROBE_ID));
  await tried("query the session guard", () => storage.getTelemetryGuard());
}

export interface ExportRunOptions {
  storage: Storage;
  mode: ExportMode;
  /** Where the files go, absolute. */
  dir: string;
  now: number;
  settleMs: number;
  /** Stream G's objective-to-step mapping when it exists (the calibration's `pace`). */
  stepKind?: (objective: string) => string;
  /** One line of the run's log; lines beginning "notice:" or "warning:" become workflow annotations. */
  log: (line: string) => void;
  /** The disk (tests pass their own); a dry run on the repository's folder lays an overlay on it. */
  fs?: ExportFsLike;
  /**
   * A writing run's private writes go to this file (absolute, outside the repository) instead of
   * the storage; scripts/telemetry-export-commit.ts applies them. Ignored by a dry run.
   */
  outbox?: string;
  /** Raw rows this run reads at most (default: runExport's MAX_ROWS). */
  maxRows?: number;
  /** A person's decision after a run stopped on a position mismatch (runExport's `resume`). */
  resume?: "next-day";
}

export interface ExportRunResult {
  report: ExportReport;
  /** True when storing the live copy failed (the script then exits non-zero). */
  liveFailed: boolean;
  /** A writing run's private writes, in order (written to `outbox`, or already applied); null for a dry run. */
  outbox: PrivateOutbox | null;
}

/** The line a run prints for a game that got automated batches in it. */
export function automatedLine(a: ExportReport["auto"][number]): string {
  return `notice: automated play of ${a.game}, all runs so far: ${a.batches} batches, ${a.sessions} sessions began, ${a.won} won, ${a.stages} stages with data`;
}

/** Runs the export. A failing storage read rejects before the cursor moves (the caller reports it). */
export async function exportTelemetryRun(opts: ExportRunOptions): Promise<ExportRunResult> {
  const { storage, mode, dir, log } = opts;
  const disk = opts.fs ?? diskFs();
  // A dry run on the repository's own folder reads its committed files and keeps every write in memory.
  const fs = mode.files ? disk : overlayFs(disk);
  const recorder = mode.dryRun ? null : recordingPrivate(storage);
  if (recorder) await probeExportPermissions(storage);
  let pending: PendingStoreLike<GameAcc>;
  let guardStore: { load(): Promise<unknown | null>; save(state: unknown): Promise<void> };
  if (recorder) {
    pending = recorder.pending;
    guardStore = recorder.guard;
  } else {
    // A dry run keeps its pending numbers and guard state in its own folder (or memory), reading production's for the rest.
    const folder = dryRunPending<GameAcc>(storage, fs, `${dir}/pending`);
    pending = { ...folder, load: async (game) => pendingValue(game, await folder.load(game)) as GameAcc | null };
    const guardFile = `${dir}/pending/${DRY_RUN_GUARD_FILE}`;
    guardStore = {
      load: async () => {
        const text = await fs.read(guardFile);
        return text !== null ? (JSON.parse(text) as unknown) : loadGuardState(storage);
      },
      save: (state) => fs.write(guardFile, JSON.stringify(state)),
    };
  }
  const sessions = {
    load: () => guardStore.load(),
    save: async (state: unknown) => {
      const fit = fitSessionState(state, SESSION_GUARD_MAX_BYTES);
      if (fit.forgot > 0) log(`warning: the per-session state was over ${SESSION_GUARD_MAX_BYTES} bytes; forgot the ${fit.forgot} oldest sessions, kept ${fit.kept}`);
      await guardStore.save(fit.state);
    },
  };
  const dryCursorFile = `${dir}/pending/${DRY_RUN_CURSOR_FILE}`;
  const cursorStore = recorder
    ? {
        load: () => storage.getTelemetryPending(PRIVATE_CURSOR_ID),
        // Not through the outbox: it must be stored before the push (see PRIVATE_CURSOR_ID).
        save: (c: PrivateCursor) => storage.putTelemetryPending(PRIVATE_CURSOR_ID, c),
      }
    : {
        load: async () => {
          const text = await fs.read(dryCursorFile);
          return text !== null ? (JSON.parse(text) as unknown) : storage.getTelemetryPending(PRIVATE_CURSOR_ID);
        },
        save: (c: PrivateCursor) => fs.write(dryCursorFile, JSON.stringify(c)),
      };
  if (mode.dryRun) {
    log(DRY_RUN_NOTICE);
    if (!mode.files) log("notice: dry run on the repository's telemetry/ folder: no file was written (set TELEMETRY_DIR to a scratch folder to see them)");
  }

  const report = await runExport({
    // Only ids the game's own published bundle knows are exported (ruling 7); versions since the last
    // content publish form one epoch (ruling 11).
    closed: closedFromStorage(storage, closedSetFromSpec),
    epochs: epochsFromStorage(storage),
    ...(opts.stepKind ? { stepKind: opts.stepKind } : {}),
    source: (day, afterKey, limit) => storage.listTelemetry(day, afterKey, limit),
    dir,
    now: opts.now,
    settleMs: opts.settleMs,
    baselines: baselinesFromStorage(storage),
    pending,
    sessions,
    cursorStore,
    ...(opts.maxRows !== undefined ? { maxRows: opts.maxRows } : {}),
    ...(opts.resume ? { resume: opts.resume } : {}),
    fs,
  });

  // The day only: the exact position holds the minute the last batch arrived and stays private.
  log(
    `notice: read ${report.read} batches (${report.skipped} skipped), ${report.sessions} new sessions; ` +
      `${report.games.length} game files written, ${report.pending.length} games with play held back; ` +
      `${report.drafts} draft and ${report.unknown} unknown-game batches left out, ${report.dropped} events with ids the game does not have dropped; ` +
      `read up to ${report.cursor ? report.cursor.day : "nothing"}` +
      `${report.unsettled ? "; newer batches left to settle" : ""}${report.more ? "; stopped at this run's row budget, the next run goes on from here" : ""}`,
  );
  // Automated play is not people, so its counts may be shown for a game still under the floor:
  // the one way to see that a scripted run on the live site arrived whole. Only games that got
  // automated batches in this run are listed, so the line says nothing about people's play.
  for (const a of report.auto) log(automatedLine(a));
  for (const p of report.problems) log(`warning: ${p}`);
  for (const f of report.wrote) log(`${mode.files ? "wrote" : "would write"} ${f}`);

  // The live copy: only when the aggregate files changed (a run that read nothing new writes none),
  // and never from a dry run.
  if (!recorder) return { report, liveFailed: false, outbox: null };
  if (mode.live && report.wrote.some((f) => f !== "state.json")) {
    if (report.live) recorder.live({ lessons: report.live.lessons, calibration: report.live.calibration, index: report.live.index, at: Date.now() });
    else log("warning: the files changed but the export gave no live copy; the running servers keep the previous one");
  }
  // The cursor as state.json carries it (the day), which is what the commit script compares.
  const outbox: PrivateOutbox = { v: 1, madeAt: opts.now, cursor: publicCursor(report.cursor), exports: report.exports, ops: recorder.ops };
  if (opts.outbox) {
    await disk.write(opts.outbox, outboxText(outbox));
    log(`notice: wrote ${outbox.ops.length} private writes to the outbox; they are applied only after the files are committed (telemetry:export:commit)`);
    return { report, liveFailed: false, outbox };
  }
  // No outbox (local storage): the files are written, the private state follows at once.
  const { liveFailed } = await applyOutbox(storage, outbox, log);
  return { report, liveFailed, outbox };
}
