/**
 * The telemetry export: raw play batches after the cursor become the aggregate files under
 * `telemetry/` (docs/feedback/streams/h-telemetry.md, docs/OPERATIONS.md "Play telemetry").
 *
 *   STORAGE=local pnpm --filter @gen/server telemetry:export     # reads .data/telemetry/
 *   STORAGE=aws TABLE_NAME=... BUCKET_NAME=... CDN_BASE=... pnpm --filter @gen/server telemetry:export
 *
 * Env: TELEMETRY_DIR (default <repo>/telemetry), TELEMETRY_SETTLE_MS (default two minutes;
 * 0 in tests so a batch just written is read). Reads only; writes files and, for games with
 * too few plays to appear in them, the storage's private pending store. Lines beginning
 * "notice:" or "warning:" become annotations in the workflow.
 */
import { join } from "node:path";
import * as specModule from "@gen/spec";
import type { GameBundle } from "@gen/spec";
import { runExport, type Baseline, type GameAcc } from "@gen/telemetry";
import { findRepoRoot, loadConfig } from "../src/config";
import { versionKeys } from "../src/keys";
import { createStorage } from "../src/storage";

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

const report = await runExport({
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
