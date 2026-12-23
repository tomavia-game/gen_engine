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
