/**
 * Run the whole pipeline for one prompt with a local host.
 *
 *   NODE_USE_ENV_PROXY=1 pnpm --filter @gen/pipeline gen "a game about being a lighthouse keeper's cat"
 *     [--no-images] [--out DIR] [--seed N] [--answer question=option ...] [--deadline MS] [--mature] [--open] [--static] [--savant] [--refs DIR]
 *
 * --savant runs every text stage on SubQ Savant (MODEL_PRESET=savant), as the site's
 * switch does.
 *
 * --mature stands for the creator ticking the 18+ box: it takes effect only when
 * intake found mature themes, as on the server.
 *
 * Writes intake.json, bundle.json, report.json, visuals.json, debug.json (timings, cost per
 * call, authoring sections) and generated images to the output folder
 * (default packages/pipeline/out/<slug>). Uses OpenAI stand-ins unless
 * ANTHROPIC_API_KEY is set.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest, PipelineHost, ReferenceCard } from "@gen/spec";
import { runIntake, runPipelineDetailed } from "../src/index";
import { slug } from "../src/util/text";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");

function parseArgs(argv: string[]) {
  const out = { prompt: "", noImages: false, outDir: "", refsDir: "", seed: 0, answers: {} as Record<string, string>, deadline: 0, mature: false, staticOnly: false, open: false, savant: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--no-images") out.noImages = true;
    else if (a === "--mature") out.mature = true;
    // Stop after the text pass with static checks only (games the engine cannot play yet).
    else if (a === "--static") out.staticOnly = true;
    // Generate open worlds before the engine enables them (PIPELINE_OPEN_WORLD=1).
    else if (a === "--open") out.open = true;
    else if (a === "--savant") out.savant = true;
    else if (a === "--out") out.outDir = argv[++i]!;
    else if (a === "--refs") out.refsDir = argv[++i]!;
    else if (a === "--seed") out.seed = Number(argv[++i]);
    else if (a === "--deadline") out.deadline = Number(argv[++i]);
    else if (a === "--answer") {
      const [q, o] = argv[++i]!.split("=");
      out.answers[q!] = o!;
    } else out.prompt = out.prompt ? `${out.prompt} ${a}` : a;
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.prompt) {
    console.error('usage: gen.ts "<prompt>" [--no-images] [--out DIR] [--seed N] [--answer q=opt] [--mature] [--open] [--static] [--savant]');
    process.exit(2);
  }
  const outDir = path.resolve(args.outDir || path.join(repo, "packages/pipeline/out", slug(args.prompt).slice(0, 40)));
  await mkdir(path.join(outDir, "assets"), { recursive: true });
  const t0 = Date.now();
  const stamp = () => `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s`;
  const env: Record<string, string | undefined> = { ...process.env };
  if (args.noImages) env.PIPELINE_NO_IMAGES = "1";
  if (args.deadline) env.PIPELINE_DEADLINE_MS = String(args.deadline);
  if (args.open) env.PIPELINE_OPEN_WORLD = "1";
  if (args.savant) env.MODEL_PRESET = "savant";

  const refsDir = args.refsDir ? path.resolve(args.refsDir) : "";
  const host: PipelineHost = {
    env,
    cdnBase: `file://${path.join(repo, "library")}`,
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
      if (u.reveal) bits.push(`reveal ${JSON.stringify(u.reveal)}`);
      if (u.cost) bits.push(`$${u.cost.usd.toFixed(4)}`);
      console.log(bits.join(" "));
    },
    async requestShots() {
      return null;
    },
    // The reference library of this machine: one card per game made with --refs (docs/REFERENCES.md).
    ...(refsDir
      ? {
          async loadReferences(): Promise<ReferenceCard[]> {
            if (!existsSync(refsDir)) return [];
            const cards: ReferenceCard[] = [];
            for (const f of (await readdir(refsDir)).sort()) if (f.endsWith(".json")) cards.push(JSON.parse(await readFile(path.join(refsDir, f), "utf8")) as ReferenceCard);
            return cards;
          },
          async saveReference(card: ReferenceCard): Promise<void> {
            await mkdir(refsDir, { recursive: true });
            await writeFile(path.join(refsDir, `${card.gameId}.json`), JSON.stringify(card, null, 1) + "\n");
          },
        }
      : {}),
  };

  const intake = await runIntake(args.prompt, host);
  await writeFile(path.join(outDir, "intake.json"), JSON.stringify(intake, null, 2));
  if (!intake.ok) {
    console.log(`refused: ${intake.refusal}`);
    return;
  }
  console.log(`${stamp()} intake: ${intake.summary}`);
  if (intake.mature?.length) console.log(`  mature themes: ${intake.mature.join(", ")}${args.mature ? " (confirmed 18+)" : " (not confirmed: toned down)"}`);
  for (const q of intake.questions) console.log(`  ? ${q.text} [${q.options.map((o) => (o.id === q.default ? `*${o.label}*` : o.label)).join(" | ")}]`);

  const gameId = slug(args.prompt).slice(0, 24);
  const { output, debug } = await runPipelineDetailed(
    { jobId: `job_${Date.now()}`, gameId, prompt: args.prompt, answers: args.answers, intake: intake.state, seed: args.seed || Math.floor(Math.random() * 1e6), ...(args.mature && intake.mature?.length ? { mature: true } : {}) },
    host,
    { log: (l) => console.log(`${stamp()} ${l}`), ...(args.staticOnly ? { stopAfter: "static" as const } : {}) },
  );
  const total = Date.now() - t0;
  await writeFile(path.join(outDir, "bundle.json"), JSON.stringify(output.bundle, null, 2));
  await writeFile(path.join(outDir, "report.json"), JSON.stringify(output.report, null, 2));
  // The visual plan's report (states, base art, state images): what the job stores as Job.visuals.
  if (output.visuals) await writeFile(path.join(outDir, "visuals.json"), JSON.stringify(output.visuals, null, 2));
  // What a server does at publish: the card joins the library, so the next run can use it.
  if (output.reference) {
    const card: ReferenceCard = { ...output.reference, gameId: output.reference.gameId || gameId, version: 1, at: Date.now() };
    await writeFile(path.join(outDir, "reference.json"), JSON.stringify(card, null, 1) + "\n");
    await host.saveReference?.(card);
  }
  if (output.reuse) await writeFile(path.join(outDir, "reuse.json"), JSON.stringify(output.reuse, null, 1) + "\n");
  await writeFile(path.join(outDir, "debug.json"), JSON.stringify({ ...debug, intakeCost: intake.cost, cost: output.cost, totalMsWithIntake: total }, null, 2));
  const s = output.bundle.spec;
  const errors = output.report.issues.filter((i) => i.severity === "error");
  const warns = output.report.issues.filter((i) => i.severity === "warn");
  const summary = [
    `${s.meta.title} — ${s.meta.tagline}`,
    ...(s.meta.mature ? [`mature: ${(s.meta.themes ?? []).join(", ")}${s.look.gore ? " (gore)" : ""}`] : []),
    `${s.meta.view} | ${s.regions.length} regions | ${s.enemies.length} enemies | ${s.bosses.length} bosses | ${s.npcs.length} npcs | ${s.quests.length} quests | ${s.dialogues.reduce((n, d) => n + d.nodes.length, 0)} dialogue nodes | ${s.rules.length} rules`,
    ...(s.open
      ? [
          `open ${s.open.family} ${s.open.size} | home ${s.open.home} | ${s.vehicles?.length ?? 0} vehicles | ${s.factions?.length ?? 0} factions | ${s.blocks?.length ?? 0} blocks | ${s.recipes?.length ?? 0} recipes | law ${s.open.wanted.faction || "none"}`,
          ...s.quests.filter((q) => q.mission).map((q) => `  mission ${q.mission!.kind} "${q.title}" (${q.mission!.giver || q.mission!.at}): ${q.stages.map((st) => `${st.objective.type} ${st.objective.ref}${st.objective.to ? `>${st.objective.to}` : ""}`).join(", ")}`),
        ]
      : []),
    `verify ok=${output.report.ok} errors=${errors.length} warns=${warns.length} repairRounds=${debug.repair.rounds} compileRepairs=${debug.repair.compileRepairs.length}`,
    `checklist ${output.report.checklist.filter((c) => c.pass).length}/${output.report.checklist.length}`,
    `time ${(total / 1000).toFixed(1)}s (pipeline ${(debug.totalMs / 1000).toFixed(1)}s) | cost $${(output.cost.usd + intake.cost.usd).toFixed(4)} | images ${output.cost.images}`,
    `timings ${Object.entries(debug.timings).map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}s`).join(" ")}`,
    `routing ${[debug.routing.small, debug.routing.mid, debug.routing.top].map((m) => m.model).join(" / ")}`,
    ...errors.map((e) => `ERROR ${e.code} ${e.path}: ${e.message}`),
    ...warns.map((e) => `warn ${e.code} ${e.path}: ${e.message}`),
    ...(output.reuse?.lines ?? []).map((l) => `reuse ${l}`),
    ...debug.notes.map((n) => `note ${n}`),
    // What the creator sees under "What we changed" (Job.changes).
    ...(output.changes ?? []).map((c) => `change ${c}`),
  ].join("\n");
  await writeFile(path.join(outDir, "summary.txt"), summary + "\n");
  console.log(`\n${summary}\n\nwrote ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
