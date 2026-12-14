/**
 * Revise a stored game with real models (docs/feedback/streams/e-revise.md, the
 * real-model round).
 *
 *   NODE_USE_ENV_PROXY=1 pnpm --filter @gen/pipeline exec tsx scripts/revise.ts <bundle.json | smoke-result.json> "<request>"
 *     [--out DIR] [--earlier "<request>" ...] [--mature] [--savant] [--deadline MS]
 *
 * The input is a GameBundle ({ spec, assets, balance }, as gen.ts writes bundle.json and
 * the server stores it) or a smoke result (packages/pipeline/smoke-results/*.json, which
 * keeps the spec only: its art is resolved again from the library). --earlier passes the
 * game's earlier revision requests, oldest first; --mature stands for the game having
 * been made with the creator's 18+ confirmation.
 *
 * Writes to the out folder (default packages/pipeline/out/revise-<slug>):
 *   bundle.json    the revised game (only when the outcome is "published")
 *   revision.json  the RevisionOutput without its bundle
 *   debug.json     triage, edit calls, balance, timings, cost per call
 *   summary.txt    outcome, areas, what changed, time and cost
 * Uses OpenAI stand-ins unless ANTHROPIC_API_KEY is set.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest, type GameBundle, type PipelineHost } from "@gen/spec";
import { runRevisionDetailed } from "../src/index";
import { slug } from "../src/util/text";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");

function parseArgs(argv: string[]) {
  const out = { input: "", request: "", outDir: "", earlier: [] as string[], mature: false, savant: false, deadline: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--out") out.outDir = argv[++i]!;
    else if (a === "--earlier") out.earlier.push(argv[++i]!);
    else if (a === "--mature") out.mature = true;
    else if (a === "--savant") out.savant = true;
    else if (a === "--deadline") out.deadline = Number(argv[++i]);
    else if (!out.input) out.input = a;
    else out.request = out.request ? `${out.request} ${a}` : a;
  }
  return out;
}

/** A bundle from a stored bundle or a smoke result. */
async function loadBundle(file: string, cdnBase: string): Promise<GameBundle> {
  const j = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
  const b = (j.bundle ?? j) as Partial<GameBundle> & Record<string, unknown>;
  const spec = parseSpec(b.spec ?? j.spec);
  const assets = b.assets && typeof b.assets === "object" && "slots" in (b.assets as object) ? (b.assets as GameBundle["assets"]) : ({ base: cdnBase, slots: {} } as unknown as GameBundle["assets"]);
  return { spec, assets, balance: (b.balance as Record<string, number> | undefined) ?? {} };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input || !args.request) {
    console.error('usage: revise.ts <bundle.json | smoke-result.json> "<request>" [--out DIR] [--earlier "<request>"] [--mature] [--savant] [--deadline MS]');
    process.exit(2);
  }
  const outDir = path.resolve(args.outDir || path.join(repo, "packages/pipeline/out", `revise-${slug(args.request).slice(0, 40)}`));
  await mkdir(path.join(outDir, "assets"), { recursive: true });
  const t0 = Date.now();
  const stamp = () => `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s`;
  const env: Record<string, string | undefined> = { ...process.env, PIPELINE_NO_IMAGES: "1" };
  if (args.deadline) env.PIPELINE_DEADLINE_MS = String(args.deadline);
  if (args.savant) env.MODEL_PRESET = "savant";
  const cdnBase = `file://${path.join(repo, "library")}`;
  const host: PipelineHost = {
    env,
    cdnBase,
    async loadLibrary(): Promise<AssetManifest> {
      const p = path.join(repo, "library/manifest.json");
      if (!existsSync(p)) return { version: 1, style: "", generatedAt: "", assets: [] };
      return JSON.parse(await readFile(p, "utf8")) as AssetManifest;
    },
    async putAsset(_gameId, name, bytes) {
      await writeFile(path.join(outDir, "assets", name), bytes);
      return `assets/${name}`;
    },
    async progress(u) {
      const bits = [`${stamp()} ${String(u.pct).padStart(3)}% ${u.stage.padEnd(8)} ${u.status}`];
      if (u.note) bits.push(`- ${u.note}`);
      if (u.cost) bits.push(`$${u.cost.usd.toFixed(4)}`);
      console.log(bits.join(" "));
    },
    async requestShots() {
      return null;
    },
  };

  const bundle = await loadBundle(path.resolve(args.input), cdnBase);
  console.log(`${stamp()} revising "${bundle.spec.meta.title}" (${bundle.spec.open ? `open ${bundle.spec.open.family}` : bundle.spec.meta.view}): ${args.request}`);
  const { output, debug } = await runRevisionDetailed(
    { jobId: `rev_${Date.now()}`, gameId: slug(bundle.spec.meta.title).slice(0, 24) || "game", prompt: args.request, bundle, n: args.earlier.length + 1, earlier: args.earlier, ...(args.mature ? { mature: true } : {}) },
    host,
    { log: (l) => console.log(`${stamp()} ${l}`) },
  );
  const total = Date.now() - t0;
  if (output.bundle) await writeFile(path.join(outDir, "bundle.json"), JSON.stringify(output.bundle, null, 2));
  const { bundle: _b, ...rest } = output;
  void _b;
  await writeFile(path.join(outDir, "revision.json"), JSON.stringify(rest, null, 2));
  await writeFile(path.join(outDir, "debug.json"), JSON.stringify({ ...debug, totalMsWall: total }, null, 2));
  const summary = [
    `request: ${args.request}`,
    `game: ${bundle.spec.meta.title} (${args.input})`,
    `outcome: ${output.outcome}${output.reason ? ` (${output.reason})` : ""}`,
    `areas: ${output.areas.join(", ") || "none"}${debug.triage ? ` (read by ${debug.triage.by}${debug.triage.rename ? ", rename" : ""})` : ""}`,
    ...(debug.triage?.balance.length ? [`balance ops: ${debug.triage.balance.map((b) => `${b.target}${b.ref ? ` ${b.ref}` : ""} ${b.direction} x${b.steps}`).join("; ")}`] : []),
    ...(debug.balance.notes.length ? [`balance: ${debug.balance.notes.join("; ")}`] : []),
    ...(Object.keys(debug.balance.bias).length ? [`boss bias: ${JSON.stringify(debug.balance.bias)}${debug.balance.confirm?.length ? ` | confirm: ${debug.balance.confirm.join(" / ")}` : ""}`] : []),
    ...(debug.edit ? [`edit calls: ${debug.edit.calls} (${debug.edit.failed} failed): ${debug.edit.labels.join(", ")}`, ...(debug.edit.removed.length ? [`removed: ${debug.edit.removed.join(", ")}`] : []), ...(debug.edit.renamed.length ? [`renamed: ${debug.edit.renamed.map(([a, b]) => `${a} -> ${b}`).join(", ")}`] : [])] : []),
    `ladder: ${output.stats?.ladder ?? "not run"}${output.stats?.newSlots !== undefined ? ` | new art slots: ${output.stats.newSlots}` : ""}`,
    ...(output.changes.length ? ["changes:", ...output.changes.map((c) => `  - ${c}`)] : []),
    ...(output.suggestions?.length ? ["suggestions:", ...output.suggestions.map((c) => `  - ${c}`)] : []),
    `time ${(total / 1000).toFixed(1)}s | cost $${output.cost.usd.toFixed(4)}`,
    `timings ${Object.entries(debug.timings).map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}s`).join(" ")}`,
    ...debug.notes.map((n) => `note ${n}`),
  ].join("\n");
  await writeFile(path.join(outDir, "summary.txt"), summary + "\n");
  console.log(`\n${summary}\n\nwrote ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
