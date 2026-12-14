/**
 * Re-verify stored games on the current build and publish what is proved as their next
 * version (src/republish.ts).
 *
 *   pnpm --filter @gen/server exec tsx scripts/republish.ts <game id>[,<game id>...]            # dry run
 *   pnpm --filter @gen/server exec tsx scripts/republish.ts <game id>[,<game id>...] --apply
 *
 * Storage comes from the environment like the server's (src/config.ts): local by default,
 * or STORAGE=aws with AWS_REGION, TABLE_NAME, BUCKET_NAME and CDN_BASE. Against the live
 * stack it runs in the ops-request workflow (docs/OPERATIONS.md). No model is called.
 */
import { loadConfig } from "../src/config";
import { selectPipeline } from "../src/pipeline";
import { createStorage } from "../src/storage";
import { republishGames } from "../src/republish";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const ids = (args.find((a) => !a.startsWith("--")) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (!ids.length || ids.some((id) => !/^[a-z0-9]{8,32}$/.test(id))) {
  console.error("usage: republish.ts <game id>[,<game id>...] [--apply]");
  process.exit(2);
}
const config = loadConfig(process.env);
const rows = await republishGames({ storage: createStorage(config), pipeline: selectPipeline(config.pipeline) }, ids, { apply, env: process.env });
for (const r of rows) {
  console.log(`::notice title=${r.outcome}::${r.id} "${r.title}": ${r.note}`);
  for (const n of r.notes) console.log(`  ${n}`);
}
if (rows.some((r) => r.outcome === "skipped" || r.outcome === "not_proved")) process.exitCode = 1;
