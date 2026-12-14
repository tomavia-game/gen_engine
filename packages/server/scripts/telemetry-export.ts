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
import type { GameBundle } from "@gen/spec";
import * as telemetryModule from "@gen/telemetry";
import { runExport, type Baseline, type GameAcc } from "@gen/telemetry";
import { findRepoRoot, loadConfig } from "../src/config";
import { versionKeys } from "../src/keys";
import { createStorage } from "../src/storage";
import { closedFromStorage, epochsFromStorage, storeLive, type ClosedSetLike } from "../src/telemetryExport";

process.env.STORAGE ??= "local";
const config = loadConfig();
const storage = createStorage(config);
const dir = process.env.TELEMETRY_DIR?.trim() || join(findRepoRoot(), "telemetry");
const settle = process.env.TELEMETRY_SETTLE_MS?.trim();

/**
 * The bot's side of the calibration: the human profile's report stored on the game's bundle
 * when it was verified (GameBundle.human, stream G). Games made before it existed have none
 * and are left out of the people-against-bot ratios.
 */
async function baseline(game: string, version: number): Promise<Baseline | null> {
  if (version < 1) return null;
  try {
    const bytes = await storage.getFile(versionKeys(game, version).bundle);
    if (!bytes) return null;
    const human = (JSON.parse(new TextDecoder().decode(bytes)) as GameBundle & { human?: unknown }).human as
      | { stages?: Record<string, unknown>; bosses?: { ref?: unknown; tries?: unknown; seconds?: unknown }[] }
      | undefined;
    if (!human || typeof human !== "object") return null;
    const stages: Baseline["stages"] = {};
    for (const [k, v] of Object.entries(human.stages ?? {})) if (typeof v === "number" && v > 0) stages[k] = v;
    const bosses: Baseline["bosses"] = {};
    for (const b of Array.isArray(human.bosses) ? human.bosses : []) {
      if (typeof b?.ref === "string" && typeof b.tries === "number" && typeof b.seconds === "number") bosses[b.ref] = { attempts: b.tries, seconds: b.seconds };
    }
    return Object.keys(stages).length || Object.keys(bosses).length ? { stages, bosses } : null;
  } catch {
    return null;
  }
}

/**
 * Stream G's mapping from an objective type to its kind of step (go, talk, use, ...), which
 * keys the calibration's `pace` block. Looked up by name so the export runs on a tree where
 * that function has not landed yet; `pace` is then left empty.
 */
const paceKind = (specModule as unknown as { paceKind?: (objective: string, o?: { boss?: boolean }) => string }).paceKind;

/*
 * WAITS ON WA (the aggregator's closed sets and epochs). Until it lands these are looked up by
 * name and passed by spread, so the script typechecks and runs on either tree. At merge:
 *   import { closedSetFromSpec } from "@gen/telemetry" and pass
 *   closed: closedFromStorage(storage, closedSetFromSpec), epochs: epochsFromStorage(storage)
 * directly in the runExport call, and read `report.live` without the cast below.
 */
const closedSetFromSpec = (telemetryModule as unknown as {
  closedSetFromSpec?: (spec: specModule.GameSpec, areaIds: readonly string[]) => ClosedSetLike;
}).closedSetFromSpec;
const closedAndEpochs =
  typeof closedSetFromSpec === "function"
    ? { closed: closedFromStorage(storage, closedSetFromSpec), epochs: epochsFromStorage(storage) }
    : {};

const report = await runExport({
  ...closedAndEpochs,
  ...(typeof paceKind === "function" ? { stepKind: (objective: string) => paceKind(objective) } : {}),
  source: (day, afterKey, limit) => storage.listTelemetry(day, afterKey, limit),
  dir,
  now: Date.now(),
  ...(settle ? { settleMs: Number(settle) } : {}),
  baselines: baseline,
  pending: {
    load: async (game) => (await storage.getTelemetryPending(game)) as GameAcc | null,
    save: (game, acc) => storage.putTelemetryPending(game, acc),
    remove: (game) => storage.deleteTelemetryPending(game),
  },
});

console.log(
  `notice: read ${report.read} batches (${report.skipped} skipped), ${report.sessions} new sessions; ` +
    `${report.games.length} game files written, ${report.pending.length} games still under the floor; ` +
    `cursor ${report.cursor ? `${report.cursor.day} ${report.cursor.key}` : "none"}${report.unsettled ? "; newer batches left to settle" : ""}`,
);
for (const p of report.problems) console.log(`warning: ${p}`);
for (const f of report.wrote) console.log(`wrote ${f}`);

// The live copy: only when the aggregate files changed (a run that read nothing new writes none).
// WAITS ON WA: `live` is ExportReport.live once it lands.
const live = (report as typeof report & { live?: { lessons: unknown; calibration: unknown; index: unknown } | null }).live;
if (report.wrote.some((f) => f !== "state.json")) {
  try {
    if (await storeLive(storage, live, Date.now())) console.log("notice: stored the live play data the running servers read");
    else console.log("warning: the files changed but the export gave no live copy; the running servers keep the previous one");
  } catch (err) {
    console.log(`warning: the live play data could not be stored: ${(err as Error).message}`);
    process.exitCode = 1;
  }
}
