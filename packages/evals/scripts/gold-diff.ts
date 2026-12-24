import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import type { Asset, AssetManifest } from "@gen/spec";
import { libraryManifest, matchGames, REPO } from "../src/suites/match/games";
import { loadGold } from "../src/suites/match/index";
import { diffGold, labelSlots, type GoldDiff } from "../src/suites/match/labelling";

function previousManifest(rev: string): AssetManifest {
  return JSON.parse(execFileSync("git", ["show", `${rev}:library/manifest.json`], { cwd: REPO, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 })) as AssetManifest;
}

const args = process.argv.slice(2).filter((a) => a !== "--");
const opt = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const since = opt("--since") ?? "33e8640";
const jsonOut = opt("--json");
const brief = args.includes("--brief");
const strict = args.includes("--strict");
const only = args.filter((a, i) => !a.startsWith("--") && !["--since", "--json"].includes(args[i - 1] ?? ""));
const m = libraryManifest();
let prev: Set<string> | undefined;
const prevIds = () => (prev ??= new Set(previousManifest(since).assets.map((a) => a.id)));
const line = (a: Asset, fresh: boolean) => `   ${fresh ? "+" : " "} ${a.id} | ${a.roles.join(",")} | ${a.biomes.slice(0, 3).join(",") || "-"} | ${brief ? a.desc.slice(0, 110) : a.desc}`;
const all: Record<string, GoldDiff> = {};
console.log(`library now: ${m.assets.length} assets`);
for (const g of matchGames().filter((x) => !only.length || only.includes(x.id))) {
  const gold = loadGold(g.id);
  const now = labelSlots(g, m);
  const needsPrev = Object.values(gold.slots).some((s) => !s.shortlist);
  const d = diffGold(gold, now, needsPrev ? prevIds() : undefined);
  all[g.id] = { removed: d.removed, added: d.added, changed: d.changed, unchanged: d.unchanged };
  console.log(`\n# ${g.id}: ${Object.keys(gold.slots).length} labelled, ${now.length} asked now; removed ${d.removed.length}, added ${d.added.length}, changed ${d.changed.length}, unchanged ${d.unchanged.length}`);
  for (const k of d.removed) console.log(`- removed ${k}`);
  for (const s of now.filter((x) => d.added.includes(x.key) || d.changed.includes(x.key))) {
    const tag = d.added.includes(s.key) ? "added" : `changed (${d.why[s.key]})`;
    console.log(`## ${s.key} [${s.kind}] ${tag}\n   ${s.text}${s.prefer.length ? ` (suits: ${s.prefer.join(", ")})` : ""}`);
    const was = new Set(gold.slots[s.key]?.shortlist ?? (needsPrev ? [...prevIds()] : []));
    for (const a of s.candidates) console.log(line(a, !was.has(a.id)));
  }
  if (d.unchanged.length) console.log(`= unchanged: ${d.unchanged.join(", ")}`);
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(all, null, 1) + "\n");
const diffs = Object.values(all);
const asked = diffs.reduce((n, d) => n + d.added.length + d.changed.length + d.unchanged.length, 0);
const stale = diffs.reduce((n, d) => n + d.added.length + d.changed.length, 0);
const removed = diffs.reduce((n, d) => n + d.removed.length, 0);
console.log(stale
  ? `\nverdict: ${stale} of ${asked} slots stale: relabel before a ranked run (README, "The match gold set")`
  : `\nverdict: fresh: all ${asked} asked slots keep a valid label${removed ? ` (${removed} labelled slots no longer asked can be dropped)` : ""}`);
if (strict && stale) process.exitCode = 1;
