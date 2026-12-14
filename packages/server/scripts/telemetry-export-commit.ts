/**
 * The second half of a writing telemetry export: applies the private writes the export left in
 * its outbox (the pending store of held play, the per-session guard, the live copy)
 * once the workflow has pushed the files (code review 5, finding 4; src/telemetryOutbox.ts).
 *
 *   STORAGE=aws TABLE_NAME=... BUCKET_NAME=... CDN_BASE=... TELEMETRY_PRIVATE_OUTBOX=... \
 *     pnpm --filter @gen/server telemetry:export:commit
 *
 * Env: TELEMETRY_PRIVATE_OUTBOX (required: the file the export wrote), TELEMETRY_DIR (default
 * <repo>/telemetry: its state.json must carry the outbox's cursor and export number, so an outbox is never
 * applied over files of another run).
 *
 * Every write is a whole-value put or a delete, so running it twice on one outbox is safe. On
 * success it removes the outbox (it holds session ids). Lines beginning "notice:" or "warning:" become annotations in
 * the workflow; "notice: applied " is the line the workflow checks for.
 */
import { readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { findRepoRoot, loadConfig } from "../src/config";
import { safeErrorText } from "../src/telemetryExport";
import { createStorage } from "../src/storage";
import { applyOutbox, parseOutbox, sameCursor, stateCursor, stateExports } from "../src/telemetryOutbox";

process.env.STORAGE ??= "local";
const fail = (why: string): never => {
  console.log(`warning: the telemetry export's private state was not applied: ${why}`);
  process.exit(1);
};
const path = process.env.TELEMETRY_PRIVATE_OUTBOX?.trim();
if (!path) fail("TELEMETRY_PRIVATE_OUTBOX is not set");
const outboxPath = resolve(path!);
const dir = resolve(process.env.TELEMETRY_DIR?.trim() || join(findRepoRoot(), "telemetry"));

const text = await readFile(outboxPath, "utf8").catch(() => null);
if (text === null) fail("the export left no outbox (it did not run, or it was a dry run)");
let outbox;
try {
  outbox = parseOutbox(text!);
} catch (err) {
  fail((err as Error).message);
}
const state = await readFile(join(dir, "state.json"), "utf8").catch(() => null);
let committed;
try {
  committed = stateCursor(state);
} catch {
  fail("telemetry/state.json is unreadable");
}
if (outbox!.ops.length > 0 && !sameCursor(outbox!.cursor, committed ?? null)) {
  fail(`the outbox was made at cursor ${JSON.stringify(outbox!.cursor)} but telemetry/state.json is at ${JSON.stringify(committed ?? null)}`);
}
// The cursor names only a day; the export's number tells two runs of one day apart.
if (outbox!.ops.length > 0 && outbox!.exports !== undefined && stateExports(state) !== outbox!.exports) {
  fail(`the outbox belongs to export ${outbox!.exports} but telemetry/state.json is at export ${stateExports(state) ?? "none"}`);
}

const storage = createStorage(loadConfig());
const result = await applyOutbox(storage, outbox!, (line) => console.log(line)).catch((err: unknown) =>
  fail(`${safeErrorText(err)} (applying the same outbox again is safe)`),
);
// Kept when the live copy failed, so the same outbox can be applied again.
if (result.liveFailed) process.exitCode = 1;
else await rm(outboxPath, { force: true });
