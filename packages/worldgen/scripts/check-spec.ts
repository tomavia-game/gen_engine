/**
 * Build and check one spec file (a bundle.json with `spec`, or a bare spec) or fixture.
 *   tsx scripts/check-spec.ts <fixture|path> [seed ...]
 */
import { readFileSync } from "node:fs";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld } from "../src/index";

const [which = "side_emberwake", ...seeds] = process.argv.slice(2);
let spec: GameSpec;
if (FIXTURES[which]) spec = FIXTURES[which]!;
else {
  const raw = JSON.parse(readFileSync(which, "utf8"));
  spec = parseSpec(raw.spec ?? raw);
}
for (const s of seeds.length ? seeds.map(Number) : [spec.meta.seed]) {
  const rep = checkWorld(spec, buildWorld(spec, s));
  console.log(`seed ${s}: ${rep.ok ? "ok" : rep.issues.length + " issues"}`);
  for (const i of rep.issues.slice(0, 12)) console.log(`  [${i.area}] ${i.kind}: ${i.what}`);
}
