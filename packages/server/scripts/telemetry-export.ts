/**
 * The telemetry export: raw play batches after the cursor become the aggregate files under
 * `telemetry/` (docs/feedback/streams/h-telemetry.md, docs/OPERATIONS.md "Play telemetry").
 *
 *   STORAGE=local pnpm --filter @gen/server telemetry:export     # reads .data/telemetry/
 *   STORAGE=aws TABLE_NAME=... BUCKET_NAME=... CDN_BASE=... pnpm --filter @gen/server telemetry:export
 *
 * Env: TELEMETRY_DIR (default <repo>/telemetry), TELEMETRY_SETTLE_MS (default three minutes;
 * 0 in local tests so a batch just written is read; with STORAGE=aws never below 90 s, one
 * minute of arrival plus the API's timeout: see telemetryKey in src/storage/types.ts),
 * TELEMETRY_EXPORT_WRITE (1 only in the workflow on main), TELEMETRY_PRIVATE_OUTBOX (a file
 * outside the repository; the workflow sets it).
 *
 * Reads only; writes files and, for games with too few plays to appear in them, the storage's
 * private pending store, and the per-session guard's state. When files changed it also stores
 * the private live copy of lessons, calibration and index that running servers read
 * (src/playData.ts; docs/OPERATIONS.md "How fresh data reaches the live site").
 *
 * With TELEMETRY_PRIVATE_OUTBOX set, a writing run does not write that private state: it writes
 * it to the outbox file, and scripts/telemetry-export-commit.ts applies it once the workflow has
 * pushed the files (code review 5, finding 4; src/telemetryOutbox.ts says why in that order).
 * Without it the run applies the private state itself after the files are written, as a local
 * run does.
 *
 * Production's pending store and live copy are shared by every branch, so with STORAGE=aws the
 * script writes them only when TELEMETRY_EXPORT_WRITE=1, which the workflow sets on `main` alone
 * (code review 3, m2). Without it the run is a dry run (exportMode in src/telemetryExport.ts):
 * it reads production's raw batches and pending store, writes the files only when TELEMETRY_DIR
 * is not the repository's own telemetry/ folder (pending accumulators then go to its pending/
 * folder, which is git-ignored under telemetry/), and stores no live copy. Local storage is not
 * shared and is always written.
 *
 * Lines beginning "notice:" or "warning:" become annotations in the workflow.
 */
import { join, relative, resolve } from "node:path";
import * as specModule from "@gen/spec";
import { findRepoRoot, loadConfig } from "../src/config";
import { createStorage } from "../src/storage";
import { exportMode, exportSettleMs } from "../src/telemetryExport";
import { exportTelemetryRun } from "../src/telemetryExportRun";

process.env.STORAGE ??= "local";
const config = loadConfig();
const storage = createStorage(config);
const repoTelemetryDir = resolve(join(findRepoRoot(), "telemetry"));
const dir = resolve(process.env.TELEMETRY_DIR?.trim() || repoTelemetryDir);
const settle = exportSettleMs(config.storage, process.env.TELEMETRY_SETTLE_MS);
if (settle.raised) console.log(`warning: TELEMETRY_SETTLE_MS is below one minute of arrival plus the API's timeout; using ${settle.ms} ms`);
const mode = exportMode({ storage: config.storage, write: process.env.TELEMETRY_EXPORT_WRITE?.trim() === "1", dir, repoTelemetryDir });
const outboxRaw = process.env.TELEMETRY_PRIVATE_OUTBOX?.trim();
const outbox = outboxRaw ? resolve(outboxRaw) : undefined;
if (outbox && !relative(findRepoRoot(), outbox).startsWith("..")) {
  // It holds session ids: it must never be where `git add -A telemetry` or anything else could commit it.
  console.log("warning: TELEMETRY_PRIVATE_OUTBOX must be outside the repository; nothing was exported");
  process.exit(1);
}
if (!mode.dryRun && config.storage === "aws" && !outbox) {
  console.log("warning: a writing run against AWS without TELEMETRY_PRIVATE_OUTBOX writes production's private state before the files are committed");
}

/**
 * Stream G's mapping from an objective type to its kind of step (go, talk, use, ...), which
 * keys the calibration's `pace` block. Looked up by name so the export runs on a tree where
 * that function has not landed yet; `pace` is then left empty.
 */
const paceKind = (specModule as unknown as { paceKind?: (objective: string, o?: { boss?: boolean }) => string }).paceKind;

// A storage read that fails (a bundle, a game record, a baseline) fails the run before
// state.json is written, so the cursor does not move past batches it could not judge.
const { liveFailed } = await exportTelemetryRun({
  storage,
  mode,
  dir,
  now: Date.now(),
  settleMs: settle.ms,
  ...(typeof paceKind === "function" ? { stepKind: (objective: string) => paceKind(objective) } : {}),
  log: (line) => console.log(line),
  ...(outbox ? { outbox } : {}),
}).catch((err: unknown) => {
  console.log(`warning: the telemetry export stopped before moving its cursor: ${(err as Error)?.message ?? String(err)}`);
  process.exit(1);
});
if (liveFailed) process.exitCode = 1;
