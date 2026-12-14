/**
 * Make a study run folder from a fixture game, for trying the Node steps without a live game:
 *
 *   node_modules/.bin/tsx scripts/study/fixture-run.ts <fixture> <dir>
 *
 * Writes <dir>/bundle.json as a GameBundle with no art and no balance: { spec, assets, balance }.
 * Fixtures: side_emberwake, top_lanternfox, open_saltmarrow, open_sundered_vale.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES } from "../../packages/spec/src/fixtures/index.ts";

const [name, dir] = process.argv.slice(2);
const spec = name ? FIXTURES[name] : undefined;
if (!spec || !dir) {
  console.error(`usage: fixture-run.ts <${Object.keys(FIXTURES).join("|")}> <dir>`);
  process.exit(2);
}
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "bundle.json"), JSON.stringify({ spec, assets: { base: "", slots: {}, assets: {} }, balance: {} }));
console.log(`wrote ${join(dir, "bundle.json")}`);
