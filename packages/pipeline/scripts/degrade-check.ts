/** Verify a smoke result's spec, degrade it, verify again: tsx scripts/degrade-check.ts <result.json> */
import { readFileSync } from "node:fs";
import { verify } from "@gen/verify";
import { degrade } from "../src/stages/repair";

const r = JSON.parse(readFileSync(process.argv[2]!, "utf8"));
const v = await verify(r.spec, { staticOnly: true });
const errs = (rep: typeof v.report) => rep.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message.slice(0, 160)}`);
console.log("before", errs(v.report));
const d = degrade(v.spec, v.report);
console.log("removed", d.removed);
console.log("after", errs((await verify(d.spec, { staticOnly: true })).report));
