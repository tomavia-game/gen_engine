/**
 * One run of the telemetry export as scripts/telemetry-export.ts makes it: runExport wired to
 * the storage, what the run may write decided by `exportMode` (code review 3, m2), the live copy
 * stored when the files changed. Kept out of the script so a test can run it against a storage
 * that refuses writes.
 */
import { closedSetFromSpec, runExport, type ExportReport, type GameAcc } from "@gen/telemetry";
import type { Storage } from "./storage/types";
import {
  DRY_RUN_NOTICE,
  baselinesFromStorage,
  closedFromStorage,
  diskFs,
  dryRunPending,
  epochsFromStorage,
  overlayFs,
  storagePending,
  storeLive,
  type ExportFsLike,
  type ExportMode,
} from "./telemetryExport";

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
}

export interface ExportRunResult {
  report: ExportReport;
  /** True when storing the live copy failed (the script then exits non-zero). */
  liveFailed: boolean;
}

/** Runs the export. A failing storage read rejects before the cursor moves (the caller reports it). */
export async function exportTelemetryRun(opts: ExportRunOptions): Promise<ExportRunResult> {
  const { storage, mode, dir, log } = opts;
  const disk = opts.fs ?? diskFs();
  // A dry run on the repository's own folder reads its committed files and keeps every write in memory.
  const fs = mode.files ? disk : overlayFs(disk);
  const pending = mode.pending === "storage" ? storagePending<GameAcc>(storage) : dryRunPending<GameAcc>(storage, fs, `${dir}/pending`);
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
    fs,
  });

  log(
    `notice: read ${report.read} batches (${report.skipped} skipped), ${report.sessions} new sessions; ` +
      `${report.games.length} game files written, ${report.pending.length} games still under the floor; ` +
      `${report.drafts} draft and ${report.unknown} unknown-game batches left out, ${report.dropped} events with ids the game does not have dropped; ` +
      `cursor ${report.cursor ? `${report.cursor.day} ${report.cursor.key}` : "none"}${report.unsettled ? "; newer batches left to settle" : ""}`,
  );
  for (const p of report.problems) log(`warning: ${p}`);
  for (const f of report.wrote) log(`${mode.files ? "wrote" : "would write"} ${f}`);

  // The live copy: only when the aggregate files changed (a run that read nothing new writes none),
  // and never from a dry run.
  let liveFailed = false;
  if (mode.live && report.wrote.some((f) => f !== "state.json")) {
    try {
      if (await storeLive(storage, report.live, Date.now())) log("notice: stored the live play data the running servers read");
      else log("warning: the files changed but the export gave no live copy; the running servers keep the previous one");
    } catch (err) {
      log(`warning: the live play data could not be stored: ${(err as Error).message}`);
      liveFailed = true;
    }
  }
  return { report, liveFailed };
}
