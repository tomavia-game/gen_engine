import { closedSetFromSpec, fitSessionState, publicCursor, runExport, type ExportReport, type GameAcc, type PrivateCursor } from "@gen/telemetry";
import { briefCatalog, writeBriefs, type WrittenBriefs } from "@gen/telemetry/brief/index";
import type { Storage } from "./storage/types";
import { recordPlayDocs } from "./telemetryDocs";
import {
  DRY_RUN_NOTICE,
  baselinesFromStorage,
  catalogsFromStorage,
  closedFromStorage,
  diskFs,
  dryRunPending,
  epochsFromStorage,
  overlayFs,
  publishedGameIds,
  safeErrorText,
  trackingFs,
  type ExportFsLike,
  type ExportMode,
  type PendingStoreLike,
} from "./telemetryExport";
import { applyOutbox, loadGuardState, outboxText, pendingValue, recordingPrivate, type PrivateOutbox } from "./telemetryOutbox";

export const DRY_RUN_GUARD_FILE = "session-guard.json";
export const SESSION_GUARD_MAX_BYTES = 2_000_000;

export const PRIVATE_CURSOR_ID = "cursor";
export const DRY_RUN_CURSOR_FILE = "cursor-private.json";
export const PROBE_ID = "probe";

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
  dir: string;
  now: number;
  settleMs: number;
  stepKind?: (objective: string) => string;
  log: (line: string) => void;
  fs?: ExportFsLike;
  outbox?: string;
  maxRows?: number;
  resume?: "next-day";
  site?: string;
}

export interface ExportRunResult {
  report: ExportReport;
  briefs: WrittenBriefs | null;
  briefFiles: string[];
  liveFailed: boolean;
  outbox: PrivateOutbox | null;
}

export function automatedLine(a: ExportReport["auto"][number]): string {
  return `notice: automated play of ${a.game}, all runs so far: ${a.batches} batches, ${a.sessions} sessions began, ${a.won} won, ${a.stages} stages with data`;
}

export async function exportTelemetryRun(opts: ExportRunOptions): Promise<ExportRunResult> {
  const { storage, mode, dir, log } = opts;
  const disk = opts.fs ?? diskFs();
  const fs = mode.files ? disk : overlayFs(disk);
  const recorder = mode.dryRun ? null : recordingPrivate(storage);
  if (recorder) await probeExportPermissions(storage);
  let pending: PendingStoreLike<GameAcc>;
  let guardStore: { load(): Promise<unknown | null>; save(state: unknown): Promise<void> };
  if (recorder) {
    pending = recorder.pending;
    guardStore = recorder.guard;
  } else {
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
    closed: closedFromStorage(storage, closedSetFromSpec),
    epochs: epochsFromStorage(storage),
    ...(opts.stepKind ? { stepKind: opts.stepKind } : {}),
    source: (day, afterKey, limit) => storage.listTelemetry(day, afterKey, limit),
    dir,
    now: opts.now,
    settleMs: opts.settleMs,
    baselines: baselinesFromStorage(storage),
    pooled: async (game) => !(await storage.getGame(game))?.variant,
    pending,
    heldGames: () => publishedGameIds(storage),
    sessions,
    cursorStore,
    ...(opts.maxRows !== undefined ? { maxRows: opts.maxRows } : {}),
    ...(opts.resume ? { resume: opts.resume } : {}),
    fs,
  });

  log(
    `notice: read ${report.read} batches (${report.skipped} skipped), ${report.sessions} new sessions; ` +
      `${report.games.length} game files written, held play of ${report.heldReleased.length} games released, ${report.probes} probe batches; ` +
      `${report.drafts} draft and ${report.unknown} unknown-game batches left out, ${report.dropped} events with ids the game does not have dropped; ` +
      `read up to ${report.cursor ? report.cursor.day : "nothing"}` +
      `${report.unsettled ? "; newer batches left to settle" : ""}${report.more ? "; stopped at this run's row budget, the next run goes on from here" : ""}`,
  );
  for (const a of report.auto) log(automatedLine(a));
  for (const p of report.problems) log(`warning: ${p}`);
  for (const f of report.wrote) log(`${mode.files ? "wrote" : "would write"} ${f}`);

  const tracked = trackingFs(fs);
  let briefs: WrittenBriefs | null = null;
  try {
    briefs = await writeBriefs({ fs: tracked.fs, dir, catalog: catalogsFromStorage(storage, briefCatalog), ...(opts.site ? { site: opts.site } : {}) });
    const serious = briefs.index.games.filter((g) => g.serious > 0).length;
    log(`notice: briefs: ${briefs.index.games.length} games with findings, ${serious} with a serious one`);
  } catch (err) {
    log(`warning: the briefs were not written: ${safeErrorText(err)}`);
  }
  const briefFiles = [...new Set(tracked.changed.map((f) => (f.startsWith(`${dir}/`) ? f.slice(dir.length + 1) : f)))];
  for (const f of briefFiles) log(`${mode.files ? "wrote" : "would write"} ${f}`);

  if (!recorder) return { report, briefs, briefFiles, liveFailed: false, outbox: null };
  if (mode.live && report.live) {
    recorder.live({ lessons: report.live.lessons, calibration: report.live.calibration, index: report.live.index, at: opts.now });
  }
  await recordPlayDocs({ storage, fs, dir, wrote: [...report.wrote, ...briefFiles], at: opts.now, docs: recorder, briefs });
  const outbox: PrivateOutbox = { v: 1, madeAt: opts.now, cursor: publicCursor(report.cursor), exports: report.exports, ops: recorder.ops };
  if (opts.outbox) {
    await disk.write(opts.outbox, outboxText(outbox));
    log(`notice: wrote ${outbox.ops.length} private writes to the outbox; they are applied only after the files are committed (telemetry:export:commit)`);
    return { report, briefs, briefFiles, liveFailed: false, outbox };
  }
  const { liveFailed } = await applyOutbox(storage, outbox, log);
  return { report, briefs, briefFiles, liveFailed, outbox };
}
