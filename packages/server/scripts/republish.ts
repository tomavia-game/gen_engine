import { loadConfig } from "../src/config";
import { selectPipeline } from "../src/pipeline";
import { createStorage } from "../src/storage";
import { republishGames } from "../src/republish";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const mark = args.includes("--mark") && !apply;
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
const rows = await republishGames({ storage: createStorage(config), pipeline: selectPipeline(config.pipeline) }, ids, {
  apply, env: process.env, mark, ...(sim ? { sim: "current" as const } : {}),
  leftOut: (n) => console.log(`::notice title=Variants left out::${n} variant ${n === 1 ? "game is" : "games are"} not part of the check of every game; their set's build proves them (variants/README.md)`),
});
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
if (apply && rows.some((r) => r.outcome === "skipped" || r.outcome === "not_proved")) process.exitCode = 1;
