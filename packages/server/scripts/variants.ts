import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../src/config";
import { variantSets } from "../src/pipeline";
import { createStorage } from "../src/storage";
import { publishVariants, unpublishVariants, type VariantOutcome } from "../src/variants/publish";

const args = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const [, value] = args.splice(i, 2);
  return value;
};
const flag = (name: string): boolean => {
  const i = args.indexOf(name);
  if (i >= 0) args.splice(i, 1);
  return i >= 0;
};
const apply = flag("--apply");
const examples = flag("--examples");
const { SET_ID, SetError, setsNamed } = variantSets;
const root = option("--root") ?? resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const files: variantSets.SetFolder = {
  read: (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : null),
  list: (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).sort() : []),
};
const [command, ...names] = args;

if ((command !== "publish" && command !== "unpublish") || !names.length || names.some((n) => n !== "all" && !SET_ID.test(n)) || (command === "unpublish" && names.includes("all"))) {
  console.error("usage: variants publish <set>...|all [--apply] [--examples] | variants unpublish <set>... [--apply]");
  process.exit(2);
}

const FAULTS = new Set<VariantOutcome["outcome"]>(["not_built", "stale", "skipped"]);
const WORDS: Record<VariantOutcome["outcome"], string> = {
  would_publish: "would publish", published: "published", would_relabel: "would relabel", relabelled: "relabelled", unchanged: "unchanged",
  not_built: "NOT BUILT", stale: "STALE", skipped: "SKIPPED", would_unpublish: "would take down", unpublished: "taken down",
};

try {
  const storage = createStorage(loadConfig(process.env));
  const wanted = command === "publish" ? setsNamed(names.includes("all") ? "all" : names, files) : [];
  const refused = examples ? [] : wanted.filter((s) => s.example);
  for (const s of refused) console.log(`::warning title=Variants ${s.id}::an example set is not published (a local run may pass --examples)`);
  const rows = command === "publish"
    ? await publishVariants({ storage }, wanted.filter((s) => !refused.includes(s)), files.read, { apply })
    : await unpublishVariants({ storage }, names, { apply });
  const sets = [...new Set(rows.map((r) => r.set))];
  for (const set of sets) {
    const own = rows.filter((r) => r.set === set);
    const bad = own.some((r) => FAULTS.has(r.outcome));
    console.log(`::${bad ? "warning" : "notice"} title=Variants ${set}::${own.map((r) => `${r.key} ${WORDS[r.outcome]}${r.version && !FAULTS.has(r.outcome) ? ` v${r.version}` : ""}`).join(", ")}`);
    for (const r of own) console.log(`  ${r.key}  /g/${r.id}  "${r.title}"  ${WORDS[r.outcome]}: ${r.note}`);
  }
  if (command === "unpublish") for (const n of names) if (!sets.includes(n)) console.log(`::notice title=Variants ${n}::no published variant of this set`);
  const count = (...o: VariantOutcome["outcome"][]) => rows.filter((r) => o.includes(r.outcome)).length;
  const faults = rows.filter((r) => FAULTS.has(r.outcome)).length;
  const tally = command === "publish"
    ? `${apply ? `${count("published")} published, ${count("relabelled")} relabelled` : `${count("would_publish")} would be published, ${count("would_relabel")} would be relabelled (dry run)`}, ${count("unchanged")} unchanged, ${faults} not published (not built, stale or skipped)`
    : `${apply ? `${count("unpublished")} taken down` : `${count("would_unpublish")} would be taken down (dry run)`}, ${faults} skipped`;
  console.log(`::notice title=Variants ${command}::${rows.length} variants in ${sets.length} sets: ${tally}; storage ${storage.kind}`);
  if (command === "unpublish" && rows.length) console.log(`  to remove them for good: "deleteGames": ${JSON.stringify(rows.map((r) => r.id))}`);
  if (faults) process.exitCode = 1;
} catch (err) {
  if (!(err instanceof SetError)) throw err;
  for (const issue of err.issues) console.log(`::error title=Bad variant set::${issue.slice(0, 300)}`);
  process.exit(2);
}
