import { readFileSync } from "node:fs";
import { verify } from "@gen/verify";
import type { GameBundle } from "@gen/spec";

for (const f of process.argv.slice(2)) {
  const b = JSON.parse(readFileSync(f, "utf8")) as GameBundle;
  const { report } = await verify(b.spec, { staticOnly: true });
  console.log(`== ${f} ok=${report.ok} checklist ${report.checklist.filter((c) => c.pass).length}/${report.checklist.length}`);
  for (const i of report.issues) if (i.severity !== "info") console.log(`  ${i.severity}${i.fixed ? "(fixed)" : ""} ${i.code} ${i.path}: ${i.message}`);
}
