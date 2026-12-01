/**
 * Regenerate src/skills/bundle.gen.ts from skills/<name>/SKILL.md at the repo root.
 *
 *   pnpm --filter @gen/pipeline skills          # write the bundle
 *   pnpm --filter @gen/pipeline skills --check  # exit 1 if it is out of date
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BUNDLE_FILE, readSkillsDir } from "../src/skills/files";
import { renderBundle } from "../src/skills/source";

const out = renderBundle(readSkillsDir());
const current = existsSync(BUNDLE_FILE) ? readFileSync(BUNDLE_FILE, "utf8") : "";
if (process.argv.includes("--check")) {
  if (current !== out) {
    console.error("skills bundle is out of date: run pnpm --filter @gen/pipeline skills");
    process.exit(1);
  }
  console.log("skills bundle is up to date");
} else if (current !== out) {
  writeFileSync(BUNDLE_FILE, out);
  console.log(`wrote ${path.relative(process.cwd(), BUNDLE_FILE)}`);
} else console.log("skills bundle already up to date");
