/** Summarise smoke results: tsx scripts/smoke-report.ts [results dir] */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2] ?? "smoke-results";
for (const f of readdirSync(dir).filter((x) => x.endsWith(".json") && !x.startsWith("_"))) {
  const r = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
  console.log(`\n== ${r.prompt} | ok=${r.ok} ${r.seconds}s (pipeline ${r.pipelineSeconds}s) $${r.usd} | repair ${r.repair?.rounds} | verify ok ${r.verify?.ok}`);
  if (r.error) console.log(`  ERROR ${String(r.error).split("\n")[0]}`);
  if (r.headline) console.log(`  ${JSON.stringify(r.headline)}`);
  for (const c of r.calls ?? []) {
    console.log(`  ${c.label.padEnd(18)} ${c.model.padEnd(30)} ${String(c.seconds).padStart(5)}s in ${String(c.tokensIn).padStart(6)} (cached ${String(c.cachedIn).padStart(6)} write ${String(c.cacheWrite).padStart(6)}) out ${String(c.tokensOut).padStart(6)} $${c.usd} ${c.stop ?? ""}${c.instructed ? " INSTRUCTED" : ""}${c.ok ? "" : " FAILED"} ${c.note ?? ""}`);
  }
  for (const e of r.verify?.errors ?? []) console.log(`  verify error: ${e}`);
  for (const n of [...(r.notes ?? []), ...(r.meterNotes ?? [])]) console.log(`  note: ${n}`);
}
