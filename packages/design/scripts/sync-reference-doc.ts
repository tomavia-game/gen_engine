/**
 * Refresh the `Cards:` lines in docs/design/reference-games.md from the card
 * data. Run from the repo root: pnpm tsx packages/design/scripts/sync-reference-doc.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { syncReferenceDoc } from "../src/reference";

const path = fileURLToPath(new URL("../../../docs/design/reference-games.md", import.meta.url));
const { text, missing } = syncReferenceDoc(readFileSync(path, "utf8"));
writeFileSync(path, text);
if (missing.length) {
  console.error(`No section for: ${missing.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log("reference-games.md is in sync");
}
