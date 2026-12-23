import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AssetManifest } from "@gen/spec";
import { buildSet } from "../src/variants/build";
import { REPO_ROOT, repoFiles } from "../src/variants/files";
import { listSets, loadSet, readBuilt, SetError, variantGameId, variantInput, type VariantSet } from "../src/variants/set";

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const [, value] = args.splice(i, 2);
  return value;
};
const only = (option("--only") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const unjudgedAt = args.indexOf("--unjudged");
const unjudged = unjudgedAt >= 0;
if (unjudged) args.splice(unjudgedAt, 1);
const files = repoFiles(option("--root"));
const [command, ...names] = args;

if (!["build", "check", "list"].includes(command ?? "") || (command !== "list" && !names.length)) {
  console.error("usage: variants build <set>... [--only A,B] [--unjudged] | variants check <set>... | variants list");
  process.exit(2);
}

const state = (set: VariantSet, key: string): string => {
  try {
    const built = readBuilt(set, key, files.read);
    if (!built) return "not built";
    return built.built.input === variantInput(set, key, files.read).hash ? "built" : "stale: build it again";
  } catch (err) {
    return err instanceof SetError ? `invalid: ${err.message.slice(0, 120)}` : "unreadable";
  }
};

let failed = false;
try {
  if (command === "list") {
    for (const id of listSets(files)) {
      const set = loadSet(id, files.read);
      console.log(`${id}${set.example ? " (example)" : ""}: ${set.question}`);
      for (const v of set.variants) console.log(`  ${v.key}  ${variantGameId(id, v.key)}  ${v.label}  (${state(set, v.key)})`);
    }
  } else {
    const manifest = JSON.parse(readFileSync(process.env.GEN_MANIFEST ?? join(REPO_ROOT, "library/manifest.json"), "utf8")) as AssetManifest;
    for (const id of names) {
      const set = loadSet(id, files.read);
      const report = await buildSet(set, { ...files, manifest, env: process.env, log: (line) => console.log(line) }, { check: command === "check", unjudged, ...(only.length ? { only } : {}) });
      for (const r of report.rows) {
        if (r.outcome === "proved" || r.outcome === "static_ok") continue;
        failed = true;
        console.log(`${id} ${r.key} "${r.label}" ${r.outcome}${r.codes?.length ? ` [${r.codes.join(", ")}]` : ""}`);
        for (const n of r.notes) console.log(`  ${n}`);
      }
      const good = report.rows.filter((r) => r.outcome === "proved" || r.outcome === "static_ok").length;
      console.log(`${id}: ${good} of ${report.rows.length} ${command === "check" ? "pass the static checks" : "proved and written"}`);
    }
  }
} catch (err) {
  if (!(err instanceof SetError)) throw err;
  for (const issue of err.issues) console.error(issue);
  process.exit(2);
}
if (failed) process.exitCode = 1;
