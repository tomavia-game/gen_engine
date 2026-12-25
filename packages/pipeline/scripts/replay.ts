import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SIDE_FEEL_MODEL_IDS, TOP_FEEL_MODEL_IDS, feelFitsGame, parseSpec, type FlatFeelModel, type GameSpec } from "@gen/spec";
import { runVerify } from "../src/adapters/verify";
import { blocking, verdict } from "../src/stages/fixes";
import { verifyAndRepair } from "../src/stages/repair";
import { unmet } from "../src/stages/promises";
import { fightsIn, promisesPeace } from "@gen/verify";
import { decompile } from "../src/compile/decompile";
import { CostMeter } from "../src/providers/cost";
import { Deadline, realClock } from "../src/util/clock";
import type { Run } from "../src/stages/context";
import type { Models } from "../src/providers/types";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const seeds = opt("seeds")?.split(",").map(Number) ?? [];
const ladderMode = args.includes("--ladder");
const genreArg = args.includes("--genre") ? args[args.indexOf("--genre") + 1] : undefined;
const budget = Number(opt("budget") ?? 100_000);
const simOverride = opt("sim") ? Number(opt("sim")) : undefined;
const feelArg = opt("feel");
const dumpDir = opt("dump");
const width = args.includes("--wide") ? 4000 : 260;
let current = "";
const files: string[] = [];
for (const a of args.filter((x, i) => !x.startsWith("--") && !["--seeds", "--budget", "--dump", "--genre", "--sim", "--feel"].includes(args[i - 1] ?? ""))) {
  if (!statSync(a).isDirectory()) {
    files.push(a);
    continue;
  }
  for (const f of readdirSync(a)) if (f.endsWith(".json") && !f.startsWith("_") && !f.startsWith("intake_")) files.push(path.join(a, f));
}

const noModels = {
  json: async () => { throw new Error("no models in replay"); },
  vision: async () => { throw new Error("no models in replay"); },
  moderate: async () => { throw new Error("no models in replay"); },
  image: async () => { throw new Error("no models in replay"); },
  routing: () => ({ notes: [] }),
} as unknown as Models;

function feltSpecs(spec: GameSpec): [string, GameSpec][] {
  if (!feelArg) return [["", spec]];
  const own: readonly FlatFeelModel[] = spec.meta.view === "side" ? SIDE_FEEL_MODEL_IDS : TOP_FEEL_MODEL_IDS;
  const named = feelArg.split(",");
  const felt = own
    .filter((m) => feelArg === "all" || named.includes(m))
    .map((m): [string, GameSpec] => [` ${m}`, { ...spec, feel: { model: m } }])
    .filter(([, s]) => feelFitsGame(s));
  return feelArg === "all" || named.includes("none") ? [[" none", spec], ...felt] : felt;
}

async function ladder(spec: GameSpec, sections?: Record<string, unknown>, axes?: unknown) {
  const d = { ...(sections ?? decompile(spec)), ...(sections ? { axes: axes ?? (sections as { axes?: unknown }).axes ?? decompile(spec).axes } : {}) } as ReturnType<typeof decompile>;
  if (genreArg) d.axes = { ...d.axes, genre: genreArg as typeof d.axes.genre };
  const notes: string[] = [];
  const run = {
    host: { env: {} } as unknown as Run["host"], models: noModels, meter: new CostMeter(), clock: realClock, deadline: new Deadline(realClock, budget),
    prompt: "", gameId: "replay", seed: spec.meta.seed, axes: d.axes, preferences: [], log: () => {}, timings: {}, notes,
    progress: async () => {},
    ...(spec.open ? { open: spec.open.family } : {}),
  } satisfies Run;
  const t = Date.now();
  try {
    const r = await verifyAndRepair(run, { brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, ...(d.idea ? { idea: d.idea } : {}), ...(d.open ? { open: d.open } : {}) });
    const L = r.ladder;
    dump(r.spec);
    console.log(`  ladder: ${L.path} in ${((Date.now() - t) / 1000).toFixed(1)} s, ${L.fullRuns} full runs, steps [${L.steps.join(" > ")}], regions ${r.spec.regions.length}/${L.authoredRegions}, ok ${r.report.ok}`);
    for (const line of L.runs) console.log(`    ${line.slice(0, width)}`);
    for (const n of notes) console.log(`    note: ${n.slice(0, 300)}`);
    for (const c of r.changes) console.log(`    change: ${c}`);
    const unkept = unmet(r.spec).filter((u) => !u.item.id.startsWith("c_engaging_")).length;
    return { path: L.path, steps: L.steps, kept: r.spec.regions.length === L.authoredRegions, seconds: (Date.now() - t) / 1000, changes: r.changes.length, unkept, fights: promisesPeace(r.spec) ? fightsIn(r.spec).length : 0 };
  } catch (err) {
    const det = (err as { detail?: { spec?: GameSpec; ladder?: { runs?: string[]; fixes?: string[] } } }).detail;
    if (det?.spec) dump(det.spec);
    console.log(`  ladder: FAILED in ${((Date.now() - t) / 1000).toFixed(1)} s: ${(err as Error).message}`);
    for (const f of det?.ladder?.fixes ?? []) console.log(`    fix: ${f.slice(0, 200)}`);
    for (const line of det?.ladder?.runs ?? []) console.log(`    ${line.slice(0, width)}`);
    return { path: "failed", steps: [], kept: false, seconds: (Date.now() - t) / 1000, changes: 0, unkept: 0, fights: 0 };
  }
}

function dump(spec: GameSpec): void {
  if (!dumpDir) return;
  mkdirSync(dumpDir, { recursive: true });
  writeFileSync(path.join(dumpDir, `${current}.spec.json`), JSON.stringify(spec));
}

const summary: { file: string; path: string; steps: string[]; kept: boolean; seconds: number; changes: number; unkept: number; fights: number }[] = [];
for (const f of files) {
  const j = JSON.parse(readFileSync(f, "utf8"));
  const raw = j.spec ?? j.bundle?.spec ?? j;
  if (!raw?.meta) continue;
  const spec: GameSpec = parseSpec(raw);
  if (simOverride !== undefined) spec.meta.sim = simOverride;
  console.log(`\n### ${path.basename(f)} (${spec.meta.view}, ${spec.regions.map((r) => r.layout).join(" ")}, seed ${spec.meta.seed}, stored ok ${j.ok})`);
  current = path.basename(f, ".json");
  if (ladderMode) {
    summary.push({ file: path.basename(f), ...(await ladder(spec, j.sections ?? (j.brief && j.skeleton ? j : undefined), j.axes)) });
    continue;
  }
  for (const [felt, game] of feltSpecs(spec)) for (const seed of seeds.length ? seeds : [spec.meta.seed]) {
    const s = { ...game, meta: { ...game.meta, seed } };
    const t = Date.now();
    const v = await runVerify(s, {});
    const vd = verdict(v.report);
    console.log(`  seed ${seed}:${felt} ${vd.pass ? "PASS" : "FAIL"} in ${Date.now() - t} ms; playtests ${v.report.playtests.map((p) => `${p.skill}:${p.outcome}@${p.seconds}s${p.stuck ? ` stuck ${p.stuck.area}(${p.stuck.x},${p.stuck.y}) on ${p.stuck.objective}: ${p.stuck.note}` : ""}`).join(" | ")}; inject skipped ${injectSkipped(v.report)}`);
    for (const i of blocking(v.report)) console.log(`    ${i.code} ${i.path}: ${i.message.slice(0, 400)}`);
  }
}
if (summary.length) {
  console.log("\n== summary");
  for (const s of summary) console.log(`${s.path.padEnd(12)} ${s.seconds.toFixed(1).padStart(6)} s  kept regions ${s.kept ? "yes" : "no "}  changes ${s.changes}  unkept ${s.unkept}  fights ${s.fights}  [${s.steps.join(" > ")}]  ${s.file}`);
}

function injectSkipped(report: { checklist: { id: string; note?: string }[] }): string {
  const note = report.checklist.find((c) => c.id === "inject")?.note ?? "";
  const m = /(\d+) of (\d+) injection checks were not run/.exec(note);
  if (m) return `${m[1]}/${m[2]}`;
  const ran = /\d+\/(\d+) injection checks passed/.exec(note);
  return ran ? `0/${ran[1]}` : "-";
}
