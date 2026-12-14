// Resolve the open-world fixtures' slots from the real library (no model call) for the
// open-world 2D harness, with the state-visual slots (class wrecks, effects) the asset stage adds.
// Writes dev/dist/open/<game>.json.
// Usage: pnpm --filter @gen/runtime exec tsx scripts/open2d-assets.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { resolveFromLibrary } from "../dev/libraryResolve";
import { mockOpenWorld } from "../src/render2d/open/mock";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "../../library/manifest.json"), "utf8")) as AssetManifest;
const out = join(root, "dev/dist/open");
mkdirSync(out, { recursive: true });
for (const [name, spec] of Object.entries(OPEN_FIXTURES)) {
  const assets = resolveFromLibrary(manifest, spec, mockOpenWorld(spec), "/library/", { states: true });
  writeFileSync(join(out, `${name}.json`), JSON.stringify(assets));
  console.log(`${name}: ${Object.keys(assets.slots).length} slots`);
}
