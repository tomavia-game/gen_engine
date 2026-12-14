/**
 * Generates the art library.
 *
 *   NODE_USE_ENV_PROXY=1 pnpm --filter @gen/assets gen -- [options]
 *
 * Options
 *   --only a,b        groups or job ids (prefix match): heroes, npcs, enemies, bosses, items,
 *                     weapons, fx, objects, biome:forest, biome (all biomes), forest_tall ...
 *   --slice           only the vertical-slice jobs
 *   --limit N         at most N jobs this run
 *   --concurrency N   parallel image requests (default 6)
 *   --dry-run         list what would run and the estimated cost; no requests
 *   --redo a,b        reject the current result of these job ids and regenerate them (a locked file keeps its
 *                     bytes: the new picture is written as <id>_r1.webp and the manifest entry follows)
 *   --lock            add every art file that is not locked yet to library/files.lock (run before handing art in)
 *   --reprocess a,b   re-slice and re-encode these jobs from cached downloads (no cost)
 *   --note "text"     extra prompt text for this run (use with --redo)
 *   --cap N           spend cap in dollars (default 110), measured from the ledger
 *   --contact         write contact sheets for the selected groups and exit
 *   --manifest        rebuild library/manifest.json and exit
 *   --work DIR        scratch directory for raw downloads (default .cache/assets-work)
 */
import { appendLock } from "../src/lock";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ImageClient, SpendLedger, estimateCost } from "../src/client";
import { contactSheet } from "../src/contact";
import { BudgetExceeded } from "../src/client";
import { type RunPaths, loadRecords, recordPath, resetJob, runJob, writeManifest } from "../src/runner";
import { type Job, allJobs } from "../src/taxonomy/jobs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);
const list = (name: string) => (arg(name) ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const paths: RunPaths = { library: join(repo, "library"), work: resolve(arg("work") ?? join(repo, ".cache/assets-work")) };
mkdirSync(paths.work, { recursive: true });
const logFile = join(paths.work, "run.log");
const log = (m: string) => {
  const line = `${new Date().toISOString().slice(11, 19)} ${m}`;
  console.log(line);
  appendFileSync(logFile, line + "\n");
};

const matches = (j: Job, sel: string[]) => !sel.length || sel.some((s) => j.group === s || j.group.startsWith(s + ":") || j.group.startsWith(s) || j.id === s || j.id.startsWith(s));

async function writeContacts(jobs: Job[]) {
  const ids = new Set(jobs.map((j) => j.id));
  const recs = loadRecords(paths).filter((r) => ids.has(r.job));
  const byGroup = new Map<string, typeof recs>();
  for (const r of recs) byGroup.set(r.group, [...(byGroup.get(r.group) ?? []), r]);
  const dir = join(paths.work, "contact");
  mkdirSync(dir, { recursive: true });
  for (const [g, rs] of byGroup) {
    const assets = rs.flatMap((r) => r.assets);
    const animated = assets.some((a) => Object.keys(a.frames).length > 1);
    const pageSize = animated ? 12 : 60;
    for (let p = 0; p * pageSize < assets.length; p++) {
      const page = assets.slice(p * pageSize, (p + 1) * pageSize);
      const png = await contactSheet(
        page.map((a) => ({ label: a.id, image: new Uint8Array(readFileSync(join(paths.library, a.file))) })),
        { cell: animated ? 520 : 170, cols: animated ? 3 : 10, title: `${g} ${p + 1}` },
      );
      const f = join(dir, `${g.replace(/[:]/g, "_")}_${p + 1}.png`);
      writeFileSync(f, png);
      log(`contact sheet ${f}`);
    }
  }
}

async function main() {
  let jobs = allJobs();
  const only = list("only");
  jobs = jobs.filter((j) => matches(j, only));
  if (flag("slice")) jobs = jobs.filter((j) => j.slice);

  if (flag("manifest")) {
    const { manifest, issues } = writeManifest(paths);
    log(`manifest: ${manifest.assets.length} assets, ${issues.length} issues`);
    for (const i of issues.slice(0, 20)) log(`  ${i.id}: ${i.problem}`);
    return;
  }
  if (flag("lock")) {
    const fresh = appendLock(paths.library);
    log(`lock: ${fresh.length} files added${fresh.length ? ` (${fresh.slice(0, 6).join(", ")}${fresh.length > 6 ? ", ..." : ""})` : ""}`);
    return;
  }
  if (flag("contact")) return writeContacts(jobs);

  const redo = list("redo");
  for (const id of redo) resetJob(paths, id, true);
  const reprocess = arg("reprocess") === "all" ? jobs.map((j) => j.id) : list("reprocess");
  for (const id of reprocess) resetJob(paths, id, false);
  if (redo.length || reprocess.length) jobs = jobs.filter((j) => redo.includes(j.id) || reprocess.includes(j.id));

  const pending = jobs.filter((j) => !existsSync(recordPath(paths, j.id)));
  const limit = Number(arg("limit") ?? Infinity);
  const run = pending.slice(0, limit);
  const est = run.reduce((s, j) => s + estimateCost(j.size, j.quality), 0);
  const ledger = new SpendLedger(join(paths.library, "ledger.jsonl"));
  log(`${jobs.length} selected, ${pending.length} pending, running ${run.length}; estimate $${est.toFixed(2)}; spent so far $${ledger.total.toFixed(2)}`);
  if (flag("dry-run")) {
    for (const j of run) log(`  ${j.id} [${j.group}] ${j.type} ${j.size} ${j.quality} -> ${j.entries.map((e) => e.id).join(", ")}`);
    return;
  }
  const cap = Number(arg("cap") ?? 110);
  const client = new ImageClient({ ledger, cap, concurrency: Number(arg("concurrency") ?? 6), log });
  const note = arg("note");
  let ok = 0, failed = 0, stop = false;
  // A worker pool: one job in flight per worker keeps memory bounded while processing.
  const queue = [...run];
  const workers = Math.max(1, Number(arg("concurrency") ?? 6));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (let j = queue.shift(); j && !stop; j = queue.shift()) await one(j);
    }),
  );
  async function one(j: Job) {
    {
      try {
        const r = await runJob(j, client, paths, { log, note });
        if (r) ok++;
        else failed++;
      } catch (e) {
        if (e instanceof BudgetExceeded) {
          if (!stop) log(String(e.message));
          stop = true;
        } else {
          failed++;
          log(`${j.id}: error ${(e as Error).stack}`);
        }
      }
    }
  }
  const { manifest, issues } = writeManifest(paths);
  log(`done: ${ok} ok, ${failed} failed; spent $${ledger.total.toFixed(2)}; manifest ${manifest.assets.length} assets, ${issues.length} issues`);
  for (const i of issues.slice(0, 20)) log(`  ${i.id}: ${i.problem}`);
  await writeContacts(run);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
