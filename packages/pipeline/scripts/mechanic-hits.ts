/**
 * Precision of the mechanic-promise detectors (#50), measured rather than assumed: runs
 * `mechanicPromiseHits` (@gen/verify, mechanics.ts) over every stored spec and writes every hit, with
 * what the repair would do with every detector switched on, to a table a separate reader judges.
 *
 *   pnpm --filter @gen/pipeline exec tsx scripts/mechanic-hits.ts [--out FILE] [--totals]
 *
 * Specs read: every generated game under smoke-results/** (the `spec` of each result file), the shipped
 * specs of the playthrough study's round A (src/testing/study/<slug>.spec.json, the `spec` of
 * docs/study/2026-12-14/data/<slug>/bundle.json on the study branch; the clockwork-mouse reconstruction
 * is left out, it was never shipped), and the bundles of round B when the study branch has them
 * (docs/study/2026-12-14-b/bundles/ on refs/remotes/origin/study-ref; fetch it with
 * `git fetch origin +claude/dazzling-turing-xmvez6-study:refs/remotes/origin/study-ref`). A spec stored
 * twice is counted once.
 *
 * Default output: docs/feedback/streams/d-controls-mechanic-hits.md. `--totals` prints the totals per
 * detector only. Tolerates an older @gen/verify without `certain` (columns read n/a), so the same script
 * measures the detectors before a change.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type GameSpec } from "@gen/spec";
import * as verify from "@gen/verify";
import * as repair from "../src/text/mechanics";
import { fallback, refreshText } from "../src/text/stale";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, "..");
const root = path.join(pkg, "..", "..");
const args = process.argv.slice(2);
const out = args.includes("--out") ? path.resolve(args[args.indexOf("--out") + 1]!) : path.join(root, "docs", "feedback", "streams", "d-controls-mechanic-hits.md");
const totalsOnly = args.includes("--totals");

type Hit = { kind: string; path: string; sentence: string; why: string; certain?: boolean; replace?: string; clause?: string };
const KINDS = ["gift", "source", "kill", "ability", "guard", "enemy", "effect", "buy", "set", "dead", "absent"];

/* ------------------------------------------------------------ the specs */

const games: { name: string; spec: GameSpec }[] = [];
const skipped: string[] = [];
const seen = new Set<string>();
function add(name: string, raw: unknown) {
  if (!raw || typeof raw !== "object") return;
  const key = createHash("sha1").update(JSON.stringify(raw)).digest("hex");
  if (seen.has(key)) return;
  seen.add(key);
  try {
    games.push({ name, spec: parseSpec(raw) });
  } catch (e) {
    skipped.push(`${name}: ${String((e as Error).message).split("\n")[0]!.slice(0, 120)}`);
  }
}

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const f of readdirSync(dir).sort()) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) files.push(...walk(p));
    else if (f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("intake_")) files.push(p);
  }
  return files;
}

const smoke = path.join(pkg, "smoke-results");
for (const f of walk(smoke)) {
  const j = JSON.parse(readFileSync(f, "utf8")) as { spec?: unknown };
  if (j.spec) add(`smoke/${path.relative(smoke, f).replace(/\.json$/, "")}`, j.spec);
}
const studyDir = path.join(pkg, "src", "testing", "study");
for (const f of readdirSync(studyDir).sort()) if (f.endsWith(".spec.json") && !f.includes("recon")) add(`study-a/${f.replace(/\.spec\.json$/, "")}`, JSON.parse(readFileSync(path.join(studyDir, f), "utf8")));
let roundB = "not on the study branch (docs/study/2026-12-14-b/bundles/ does not exist on refs/remotes/origin/study-ref)";
try {
  const ls = execFileSync("git", ["ls-tree", "--name-only", "refs/remotes/origin/study-ref", "docs/study/2026-12-14-b/bundles/"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter((l) => l.endsWith(".json"));
  if (ls.length) {
    for (const f of ls) {
      const b = JSON.parse(execFileSync("git", ["show", `refs/remotes/origin/study-ref:${f}`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 })) as { spec?: unknown };
      add(`study-b/${path.basename(f, ".json")}`, b.spec ?? b);
    }
    roundB = `${ls.length} bundles read`;
  }
} catch {
  // No study ref fetched: round B is reported as missing.
}

// The bundles the study committed: round B and its edits, round C and its edits (docs/study/<date>/data/<slug>/bundle*.json).
const committed: string[] = [];
for (const [tag, date] of [["study-b", "2026-12-14-b"], ["study-c", "2026-12-16"]] as const) {
  const dir = path.join(root, "docs", "study", date, "data");
  let n = 0;
  try {
    for (const slug of readdirSync(dir).sort()) {
      const d = path.join(dir, slug);
      if (!statSync(d).isDirectory()) continue;
      for (const f of readdirSync(d).sort()) {
        if (!/^bundle(-v\d+)?\.json$/.test(f)) continue;
        const b = JSON.parse(readFileSync(path.join(d, f), "utf8")) as { spec?: unknown };
        add(`${tag}/${slug}${f === "bundle.json" ? "" : f.replace(/^bundle|\.json$/g, "")}`, b.spec ?? b);
        n++;
      }
    }
  } catch {
    // The folder is not in this checkout.
  }
  committed.push(`${date}: ${n} bundles`);
}

/* ------------------------------------------------------------- the hits */

const hasRepair = typeof (repair as { repairMechanicPromises?: unknown }).repairMechanicPromises === "function";
const ALL = new Set(KINDS) as ReadonlySet<verify.MechanicKind>;
const cell = (s: string) => s.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();

interface Row { game: string; hit: Hit; action: string }
const rows: Row[] = [];
for (const g of games) {
  const world = repair.shippedWorld(g.spec);
  const hits = verify.mechanicPromiseHits(g.spec, world) as Hit[];
  if (!hits.length) continue;
  const acts = new Map<string, string>();
  if (hasRepair) {
    const copy = structuredClone(g.spec);
    const r = (repair as unknown as { repairMechanicPromises: (s: GameSpec, f: typeof fallback, w: unknown, k: ReadonlySet<string>) => { actions: { path: string; sentence: string; action: string; detail: string }[] } }).repairMechanicPromises(copy, fallback, world, ALL);
    for (const a of r.actions) {
      const k = `${a.path}\u0000${a.sentence}`;
      if (acts.has(k) && a.action === "none") continue;
      acts.set(k, a.action === "replace" ? `replace with "${a.detail}"` : a.action === "cut" ? `cut "${a.detail}"` : a.action === "drop" ? `drop${a.detail ? ` (${a.detail})` : ""}` : a.action === "keep" ? `nothing: ${a.detail}` : `nothing (${a.detail})`);
    }
  }
  for (const h of hits) rows.push({ game: g.name, hit: h, action: hasRepair ? acts.get(`${h.path}\u0000${h.sentence}`) ?? "nothing (no change: the sentence was rewritten by an earlier hit)" : "n/a" });
}

const totals = KINDS.map((k) => {
  const of = rows.filter((r) => r.hit.kind === k);
  return { kind: k, hits: of.length, certain: of.filter((r) => r.hit.certain).length, games: new Set(of.map((r) => r.game)).size, known: of.some((r) => r.hit.certain !== undefined) };
});

if (totalsOnly) {
  console.log(`${games.length} specs, ${rows.length} hits`);
  for (const t of totals) console.log(`${t.kind}\t${t.hits} hits\t${t.known ? t.certain : "n/a"} certain\t${t.games} games`);
  process.exit(0);
}

/* ----------------------------------------- the study, every detector on */

const ROUND_A = ["ringside-couriers", "cannery-row", "sky-shepherd", "hotel-heron", "drowned-archive", "pumpkin-watch"];
const studyRows: string[] = [];
if (hasRepair) {
  const texts = (s: GameSpec) => Object.fromEntries(verify.readableText(s).map((t) => [t.path, t.text]));
  for (const slug of ROUND_A) {
    const s = games.find((g) => g.name === `study-a/${slug}`)?.spec;
    if (!s) continue;
    const before = verify.mechanicPromiseHits(s, repair.shippedWorld(s));
    const off = structuredClone(s);
    refreshText(off, structuredClone(s));
    const on = structuredClone(s);
    const was = repair.MECHANIC_REPAIR.kinds;
    repair.MECHANIC_REPAIR.kinds = ALL;
    try { refreshText(on, structuredClone(s)); } finally { repair.MECHANIC_REPAIR.kinds = was; }
    const after = verify.mechanicPromiseHits(on, repair.shippedWorld(on));
    const a = texts(off), b = texts(on);
    const changed = Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).length;
    studyRows.push(`| ${slug} | ${before.length} | ${before.filter((h) => h.certain).length} | ${after.length} | ${after.filter((h) => h.certain).length} | ${changed} |`);
  }
}

/* ------------------------------------------------------------ the file */

const md: string[] = [];
md.push("# Mechanic promises (#50): every hit, for judging");
md.push("");
md.push("Written by `pnpm --filter @gen/pipeline exec tsx scripts/mechanic-hits.ts` (do not edit by hand; regenerate). Each row is one hit of `mechanicPromiseHits` (`packages/verify/src/mechanics.ts`) on a stored spec: the game, the detector, whether the hit is certain, the text's path, the full sentence, the reason, and what the repair (`packages/pipeline/src/text/mechanics.ts`) would do with every detector switched on. The repair acts on certain hits only, and only for the detectors in `MECHANIC_REPAIR.kinds`, which is empty: a detector is switched on once a reader other than its author has judged its hits here and found none false.");
md.push("");
md.push("The verdict column is for that reader: `true` (the sentence is false as the reason says, and the repair is right), `false` (the hit is wrong: the sentence is true or means something else), or `true, bad repair` (the sentence is false but the repair loses something the player needs).");
md.push("");
md.push(`Specs read: ${games.length} (${games.filter((g) => g.name.startsWith("smoke/")).length} from packages/pipeline/smoke-results, ${games.filter((g) => g.name.startsWith("study-a/")).length} shipped specs of the study's round A, round B on the study ref: ${roundB}; committed study data: ${committed.join(", ")}). Duplicates counted once.${skipped.length ? ` Not parsed: ${skipped.length} (${skipped.join("; ")}).` : ""}`);
md.push("");
md.push("## Totals per detector");
md.push("");
md.push("| detector | hits | certain | games |");
md.push("|---|---|---|---|");
for (const t of totals) md.push(`| ${t.kind} | ${t.hits} | ${t.known ? t.certain : "n/a"} | ${t.games} |`);
md.push(`| all | ${rows.length} | ${rows.filter((r) => r.hit.certain).length} | ${new Set(rows.map((r) => r.game)).size} |`);
md.push("");
if (studyRows.length) {
  md.push("## Round A with every detector switched on");
  md.push("");
  md.push("What being careful costs: the hits before the text pass, the hits after it with every detector switched on (the uncertain ones stay, as do certain ones the repair refused), and how many player-facing strings differ from the same pass with the repair off.");
  md.push("");
  md.push("| game | hits before | certain before | hits after | certain after | strings changed |");
  md.push("|---|---|---|---|---|---|");
  md.push(...studyRows);
  md.push("");
}
md.push("## Every hit");
md.push("");
md.push("| game | detector | certain | path | sentence | reason | repair (every detector on) | verdict |");
md.push("|---|---|---|---|---|---|---|---|");
for (const r of rows) md.push(`| ${cell(r.game)} | ${r.hit.kind} | ${r.hit.certain === undefined ? "n/a" : r.hit.certain ? "yes" : "no"} | ${cell(r.hit.path)} | ${cell(r.hit.sentence)} | ${cell(r.hit.why)} | ${cell(r.action)} |  |`);
md.push("");
writeFileSync(out, md.join("\n"));
console.log(`${games.length} specs, ${rows.length} hits (${rows.filter((r) => r.hit.certain).length} certain) -> ${path.relative(process.cwd(), out)}`);
