import { readFileSync } from "node:fs";
import { reverify } from "../src/rebalance";
const bundle = JSON.parse(readFileSync("docs/study/2026-12-17/bundles/last-ferry.json", "utf8"));
const r = await reverify(bundle, {});
console.log("ok", r.ok, "codes", JSON.stringify(r.codes ?? []), "repairsNotKept", (r as any).repairsNotKept ?? false, "conditions", JSON.stringify((r as any).conditions ?? []));
console.log("repaired:\n  " + (r.repaired ?? []).join("\n  "));
console.log("notes:\n  " + r.notes.join("\n  "));
