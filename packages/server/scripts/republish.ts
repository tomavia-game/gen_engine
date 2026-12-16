/**
 * Re-verify stored games on the current build and publish what is proved as their next
 * version (src/republish.ts).
 *
 *   pnpm --filter @gen/server exec tsx scripts/republish.ts <game id>[,<game id>...]            # dry run
 *   pnpm --filter @gen/server exec tsx scripts/republish.ts <game id>[,<game id>...] --apply
 *   pnpm --filter @gen/server exec tsx scripts/republish.ts all                                 # check every published game; never publishes
 *   ... <game id>[,<game id>...] --sim [--apply]                                                  # at the current simulation version (named games only)
 *   ... all --mark                                                                              # the check also records its verdict on each game
 *
 * The check prints one line per game: passes (as it is), passes with new numbers (balance or
 * the human profile's figures changed), passes after a code repair (the stored game needed the
 * engine's own deterministic repair first; the lines say what it changed), fails (with what verification said) or skipped.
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
// --mark: a check also records its verdict on each game (shown to that game's creator only). Never with --apply.
const mark = args.includes("--mark") && !apply;
// --sim: bring each named game to the current simulation version (never with all).
const sim = args.includes("--sim");
const first = args.find((a) => !a.startsWith("--")) ?? "";
const ids = first === "all" ? ("all" as const) : first.split(",").map((s) => s.trim()).filter(Boolean);
if (ids !== "all" && (!ids.length || ids.some((id) => !/^[a-z0-9]{8,32}$/.test(id)))) {
  console.error("usage: republish.ts <game id>[,<game id>...] | all  [--apply]");
  process.exit(2);
}
if (ids === "all" && apply) {
  console.error("republish.ts all is a check only: name the games to republish them");
  process.exit(2);
}
if (ids === "all" && sim) {
  console.error("republish.ts all --sim is refused: name the games to bring to the current simulation version");
  process.exit(2);
}
const config = loadConfig(process.env);
const rows = await republishGames({ storage: createStorage(config), pipeline: selectPipeline(config.pipeline) }, ids, { apply, env: process.env, mark, ...(sim ? { sim: "current" as const } : {}) });
for (const r of rows) {
  const verdict = { unchanged: "passes", would_republish: "passes with new numbers", would_repair: "passes after a code repair", republished: "republished", not_proved: "fails", skipped: "skipped" }[r.outcome];
  const withConditions = r.conditions?.length && r.outcome !== "not_proved" && r.outcome !== "skipped";
  console.log(`::notice title=${verdict}${withConditions ? ", with known conditions" : ""}::${r.id} "${r.title}": ${r.note}${withConditions ? `; ${r.conditions!.join("; ")}` : ""}${r.codes?.length ? ` [${r.codes.join(", ")}]` : ""}${r.seconds !== undefined ? ` (${r.seconds} s)` : ""}`);
  for (const n of r.simChanged ?? []) console.log(`  change: ${n}`);
  for (const n of r.repairs ?? []) console.log(`  repair: ${n}`);
  for (const n of r.notes) console.log(`  ${n}`);
}
const count = (o: string) => rows.filter((r) => r.outcome === o).length;
console.log(`::notice title=Republish ${apply ? "run" : "check"}::${rows.length} games: ${count("unchanged")} pass as they are, ${count("would_republish") + rows.filter((r) => r.outcome === "republished" && !r.repairs?.length).length} pass with new numbers, ${count("would_repair") + rows.filter((r) => r.outcome === "republished" && r.repairs?.length).length} pass after a code repair, ${count("not_proved")} fail, ${count("skipped")} skipped; of those that pass, ${rows.filter((r) => r.conditions?.length && r.outcome !== "not_proved" && r.outcome !== "skipped").length} pass with known conditions`);
// A check reports; only a run that was asked to publish and could not fails the workflow.
if (apply && rows.some((r) => r.outcome === "skipped" || r.outcome === "not_proved")) process.exitCode = 1;
