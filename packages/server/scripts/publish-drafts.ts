/**
 * Publish the drafts made before automatic publishing (src/backfill.ts).
 *
 *   pnpm --filter @gen/server exec tsx scripts/publish-drafts.ts            # dry run: lists what would be published
 *   pnpm --filter @gen/server exec tsx scripts/publish-drafts.ts --apply    # publishes them
 *   ... --only <id>,<id>                                                    # only these games
 *   ... --apply --expect <n>                                                # refuse unless exactly n drafts would be published
 *
 * Storage comes from the environment like the server's (src/config.ts): local by default
 * (DATA_DIR), or STORAGE=aws with AWS_REGION, TABLE_NAME, BUCKET_NAME and CDN_BASE. Against
 * the live stack it runs in the ops-request workflow (docs/OPERATIONS.md). Lines starting
 * with "::notice" are GitHub annotations.
 */
import { loadConfig } from "../src/config";
import { createStorage } from "../src/storage";
import { publishDrafts } from "../src/backfill";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const onlyAt = args.indexOf("--only");
const only = onlyAt >= 0 ? (args[onlyAt + 1] ?? "").split(",").map((s) => s.trim()).filter(Boolean) : [];

const expectAt = args.indexOf("--expect");
const expect = expectAt >= 0 ? Number(args[expectAt + 1]) : undefined;
if (expect !== undefined && (!Number.isInteger(expect) || expect < 0)) {
  console.error("--expect needs the number of drafts the dry run printed");
  process.exit(2);
}

const storage = createStorage(loadConfig(process.env));
const rows = await publishDrafts({ storage }, { apply, ...(only.length ? { only } : {}), ...(expect !== undefined ? { expect } : {}) });
for (const r of rows) console.log(`::notice title=${r.outcome}::${r.id} "${r.title}"${r.mature ? " (mature)" : ""}: ${r.note}`);
const n = (o: string) => rows.filter((r) => r.outcome === o).length;
console.log(`::notice title=Old drafts::${apply ? `${n("published")} published` : `${n("would_publish")} would be published (dry run)`}, ${n("skipped")} skipped, storage ${storage.kind}`);
