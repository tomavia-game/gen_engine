/**
 * Resolved sample bundles for the hand-written fixtures in @gen/spec, built
 * with the offline resolver against the real library (no API calls):
 *   tsx scripts/build-samples.ts [library base URL]
 * Writes examples/fixture_<name>/bundle.json and report.json.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameBundle } from "@gen/spec";
import { runVerify } from "../src/adapters/verify";
import { resolveAssetsOffline } from "../src/assets/offline";
import { applyToSpec } from "../src/assets/resolve";

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_LIBRARY_BASE = "https://d1zhf2wxpvvme5.cloudfront.net/lib";
const base = process.argv[2] ?? process.env.SAMPLE_LIBRARY_BASE ?? DEFAULT_LIBRARY_BASE;
const manifest = JSON.parse(await readFile(path.resolve(here, "../../../library/manifest.json"), "utf8")) as AssetManifest;

for (const [name, fixture] of Object.entries(FIXTURES)) {
  const { spec, report } = await runVerify(fixture, { staticOnly: true });
  const assets = resolveAssetsOffline(spec, manifest, base);
  const bundle: GameBundle = { spec: applyToSpec(spec, assets), assets, balance: report.balance };
  const dir = path.resolve(here, "../examples", `fixture_${name}`);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "bundle.json"), JSON.stringify(bundle, null, 1) + "\n");
  await writeFile(path.join(dir, "report.json"), JSON.stringify(report, null, 1) + "\n");
  console.log(`${name}: ${Object.keys(assets.slots).length} slots, ${Object.keys(assets.assets).length} assets, verify ok ${report.ok}`);
}
