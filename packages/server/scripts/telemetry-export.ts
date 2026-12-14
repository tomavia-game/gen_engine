/**
 * The telemetry export: raw play batches after the cursor become the aggregate files under
 * `telemetry/` (docs/feedback/streams/h-telemetry.md, docs/OPERATIONS.md "Play telemetry").
 *
 *   STORAGE=local pnpm --filter @gen/server telemetry:export     # reads .data/telemetry/
 *   STORAGE=aws TABLE_NAME=... BUCKET_NAME=... CDN_BASE=... pnpm --filter @gen/server telemetry:export
 *
 * Env: TELEMETRY_DIR (default <repo>/telemetry), TELEMETRY_SETTLE_MS (default two minutes;
 * 0 in tests so a batch just written is read). Reads only; writes files and, for games with
 * too few plays to appear in them, the storage's private pending store. When files changed it
 * also stores the private live copy of lessons, calibration and index that running servers
 * read (src/playData.ts; docs/OPERATIONS.md "How fresh data reaches the live site"). Lines
 * beginning "notice:" or "warning:" become annotations in the workflow.
 */
import { join } from "node:path";
import * as specModule from "@gen/spec";
import { closedSetFromSpec, runExport, type GameAcc } from "@gen/telemetry";
import { findRepoRoot, loadConfig } from "../src/config";
import { createStorage } from "../src/storage";
import { baselinesFromStorage, closedFromStorage, epochsFromStorage, storeLive } from "../src/telemetryExport";

process.env.STORAGE ??= "local";
const config = loadConfig();
const storage = createStorage(config);
const dir = process.env.TELEMETRY_DIR?.trim() || join(findRepoRoot(), "telemetry");
const settle = process.env.TELEMETRY_SETTLE_MS?.trim();

/**
 * Stream G's mapping from an objective type to its kind of step (go, talk, use, ...), which
 * keys the calibration's `pace` block. Looked up by name so the export runs on a tree where
 * that function has not landed yet; `pace` is then left empty.
 */
const paceKind = (specModule as unknown as { paceKind?: (objective: string, o?: { boss?: boolean }) => string }).paceKind;

// A storage read that fails (a bundle, a game record, a baseline) fails the run before
// state.json is written, so the cursor does not move past batches it could not judge.
const report = await runExport({
  // Only ids the game's own published bundle knows are exported (ruling 7); versions since the last
  // content publish form one epoch (ruling 11).
  closed: closedFromStorage(storage, closedSetFromSpec),
  epochs: epochsFromStorage(storage),
  ...(typeof paceKind === "function" ? { stepKind: (objective: string) => paceKind(objective) } : {}),
  source: (day, afterKey, limit) => storage.listTelemetry(day, afterKey, limit),
  dir,
  now: Date.now(),
  ...(settle ? { settleMs: Number(settle) } : {}),
  baselines: baselinesFromStorage(storage),
  pending: {
    load: async (game) => (await storage.getTelemetryPending(game)) as GameAcc | null,
    save: (game, acc) => storage.putTelemetryPending(game, acc),
    remove: (game) => storage.deleteTelemetryPending(game),
  },
}).catch((err: unknown) => {
  console.log(`warning: the telemetry export stopped before moving its cursor: ${(err as Error)?.message ?? String(err)}`);
  process.exit(1);
});

console.log(
  `notice: read ${report.read} batches (${report.skipped} skipped), ${report.sessions} new sessions; ` +
    `${report.games.length} game files written, ${report.pending.length} games still under the floor; ` +
    `${report.drafts} draft and ${report.unknown} unknown-game batches left out, ${report.dropped} events with ids the game does not have dropped; ` +
    `cursor ${report.cursor ? `${report.cursor.day} ${report.cursor.key}` : "none"}${report.unsettled ? "; newer batches left to settle" : ""}`,
);
for (const p of report.problems) console.log(`warning: ${p}`);
for (const f of report.wrote) console.log(`wrote ${f}`);

// The live copy: only when the aggregate files changed (a run that read nothing new writes none).
const live = report.live;
if (report.wrote.some((f) => f !== "state.json")) {
  try {
    if (await storeLive(storage, live, Date.now())) console.log("notice: stored the live play data the running servers read");
    else console.log("warning: the files changed but the export gave no live copy; the running servers keep the previous one");
  } catch (err) {
    console.log(`warning: the live play data could not be stored: ${(err as Error).message}`);
    process.exitCode = 1;
  }
}
