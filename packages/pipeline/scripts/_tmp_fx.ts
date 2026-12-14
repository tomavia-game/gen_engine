import { readFileSync } from "node:fs";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { resolveAssetsOffline } from "../src/assets/offline";
import { baseCoverage } from "../src/visuals/base";
const manifest = JSON.parse(readFileSync("../../library/manifest.json", "utf8"));
for (const [name, spec] of Object.entries({ ...FIXTURES, ...OPEN_FIXTURES })) {
  const r = resolveAssetsOffline(spec, manifest, "");
  const c = baseCoverage(spec, r, manifest);
  console.log(`=== ${name} matched ${c.matched} poor ${c.poor} wrong ${c.wrong_kind} none ${c.none}`);
  for (const i of c.all.filter((x) => x.how === "wrong_kind" || x.how === "none")) console.log(`${i.how.padEnd(10)} ${i.slot.padEnd(28)} ${String(i.asset).padEnd(26)} ${i.look.slice(0,50)} | ${i.why?.split(";")[0]}`);
}
