/** Verify a smoke result's spec and degrade it in repeated passes, as the pipeline does: tsx scripts/degrade-check.ts <result.json> */
import { readFileSync } from "node:fs";
import { verify } from "@gen/verify";
import { degrade } from "../src/stages/repair";

const r = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
let v = await verify(r.spec, { staticOnly: true });
const blocking = () => v.report.issues.filter((i) => i.severity === "error" && !i.fixed && i.code !== "checklist.fail").map((i) => `${i.code}: ${i.message.slice(0, 140)}`);
console.log("pass 0", blocking());
for (let pass = 1; pass <= 3 && blocking().length; pass++) {
  const d = degrade(v.spec, v.report);
  if (!d.removed.length) break;
  v = await verify(d.spec, { staticOnly: true });
  console.log(`pass ${pass}`, d.removed, blocking());
}
