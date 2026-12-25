import { join, resolve } from "node:path";
import * as specModule from "@gen/spec";
import { findRepoRoot, loadConfig } from "../src/config";
import { createStorage } from "../src/storage";
import { exportMaxRows, exportMode, exportResume, exportSettleMs, outboxPathProblem, safeErrorText } from "../src/telemetryExport";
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
const outboxProblem = outbox ? outboxPathProblem(findRepoRoot(), outbox) : null;
if (outboxProblem) {
  console.log(`warning: ${outboxProblem}; nothing was exported`);
  process.exit(1);
}
const maxRows = exportMaxRows(process.env.TELEMETRY_EXPORT_MAX_ROWS);
const resume = exportResume(process.env.TELEMETRY_EXPORT_RESUME);
if (!mode.dryRun && config.storage === "aws" && !outbox) {
  console.log("warning: a writing run against AWS without TELEMETRY_PRIVATE_OUTBOX writes production's private state before the files are committed");
}

const site = process.env.TELEMETRY_SITE?.trim();

const paceKind = (specModule as unknown as { paceKind?: (objective: string, o?: { boss?: boolean }) => string }).paceKind;

const { liveFailed } = await exportTelemetryRun({
  storage,
  mode,
  dir,
  now: Date.now(),
  settleMs: settle.ms,
  ...(typeof paceKind === "function" ? { stepKind: (objective: string) => paceKind(objective) } : {}),
  log: (line) => console.log(line),
  ...(outbox ? { outbox } : {}),
  ...(maxRows !== undefined ? { maxRows } : {}),
  ...(resume ? { resume } : {}),
  ...(site ? { site } : {}),
}).catch((err: unknown) => {
  console.log(`warning: the telemetry export stopped and committed nothing: ${safeErrorText(err)}`);
  process.exit(1);
});
if (liveFailed) process.exitCode = 1;
