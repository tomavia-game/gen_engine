import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { referenceCheckNote, type AssetManifest, type GameBundle, type PipelineHost, type ReferenceCard } from "@gen/spec";
import { buildReference, runIntake } from "../src/index";
import { axesRecord } from "../src/reference/axes";
import { referenceCheck } from "../src/reference/check";
import { buildReferenceCard } from "../src/reference/card";
import { embedText, withEmbedding } from "../src/reference/embed";
import { referenceMode } from "../src/reference/mode";
import { queryOf } from "../src/reference/query";
import { admissible, axesScore, cosineRaw, keywordScore, REFERENCE_TUNING, similarity } from "../src/reference/similarity";
import { prepareRun } from "../src/run";

async function main() {
  const argv = process.argv.slice(2);
  let dir = "";
  let requestsFile = "";
  let mature = false;
  let open = false;
  const prompts: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--bundles") dir = argv[++i] ?? "";
    else if (a === "--requests") requestsFile = argv[++i] ?? "";
    else if (a === "--mature") mature = true;
    else if (a === "--open") open = true;
    else prompts.push(a);
  }
  if (!dir || !existsSync(dir)) {
    console.error('usage: ref-probe --bundles DIR [--requests FILE] "prompt" ["prompt" ...] [--mature] [--open]');
    process.exit(2);
  }
  const env: Record<string, string | undefined> = { ...process.env, ...(open ? { PIPELINE_OPEN_WORLD: "1" } : {}) };
  const requests = requestsFile ? (JSON.parse(await readFile(requestsFile, "utf8")) as Record<string, string>) : {};
  const cards: ReferenceCard[] = [];
  for (const f of (await readdir(dir)).sort()) {
    if (!f.endsWith(".json")) continue;
    const bundle = JSON.parse(await readFile(path.join(dir, f), "utf8")) as GameBundle;
    const id = f.replace(/\.json$/, "");
    const card = requests[id] ? await withEmbedding(buildReferenceCard({ bundle, prompt: requests[id] }), env) : await buildReference(bundle, env);
    cards.push({ ...card, gameId: id, version: 1, at: 0 });
  }
  console.log(`${cards.length} cards: ${cards.map((c) => `${c.gameId} ${c.what.kind}/${c.what.view}${c.what.family ? `/${c.what.family}` : ""}${c.mature ? " mature" : ""}${c.what.subject ? ` subject:${c.what.subject}` : ""}${c.what.embedding ? "" : " (no embedding)"}`).join("; ")}`);
  console.log("\npairs (row asks, column is the card; * reaches the bar):");
  for (const a of cards) {
    const cells = cards.filter((b) => b !== a).map((b) => {
      const sc = similarity({ what: a.what, mature: true }, b);
      return `${b.gameId.slice(0, 6)} ${sc.toFixed(2)}${sc >= REFERENCE_TUNING.useAt ? "*" : ""}`;
    });
    console.log(`  ${a.gameId.slice(0, 6)}: ${cells.join("  ")}`);
  }
  for (const c of cards) console.log(`  ${c.gameId} keywords: ${c.what.keywords.join(" ")}`);
  const host: PipelineHost = {
    env,
    cdnBase: "",
    loadLibrary: async (): Promise<AssetManifest> => ({ version: 1, style: "", generatedAt: "", assets: [] }),
    putAsset: async () => "",
    progress: async () => {},
    requestShots: async () => null,
    loadReferences: async () => cards,
  };
  for (const prompt of prompts) {
    const intake = await runIntake(prompt, host);
    if (!intake.ok) {
      console.log(`refused: ${intake.refusal}`);
      continue;
    }
    const confirmed = mature && !!intake.mature?.length;
    const { run } = await prepareRun({ jobId: "probe", gameId: "probe", prompt, answers: {}, intake: intake.state, seed: 1, ...(confirmed ? { mature: true } : {}) }, host);
    let line = "no summary";
    const pack = await referenceCheck({
      host, axes: axesRecord(run.axes), ...(run.open ? { open: run.open } : {}), prompt, mature: confirmed,
      report: (s) => (line = referenceCheckNote({ mode: referenceMode(env), ...s })),
    });
    console.log(`\n${JSON.stringify(prompt)}${run.open ? ` (open world: ${run.open})` : ""}\n  ${line}`);
    const query = queryOf({ axes: axesRecord(run.axes), ...(run.open ? { open: run.open } : {}), prompt, mature: confirmed });
    const e = await embedText(env, query.what.concept, {});
    if (e) query.what = { ...query.what, embedding: e };
    console.log(`  query keywords: ${query.what.keywords.join(" ")}`);
    for (const c of cards.filter((c) => admissible(query, c))) {
      const raw = e && c.what.embedding ? cosineRaw(e.vector, c.what.embedding.vector) : 0;
      console.log(`  ${c.gameId}: score ${similarity(query, c).toFixed(3)}; axes ${axesScore(query.what, c.what).toFixed(2)}, keywords ${keywordScore(query.what.keywords, c.what.keywords).toFixed(2)} (subject needs ${REFERENCE_TUNING.subject.keywords}), cosine ${raw.toFixed(3)} (subject needs ${REFERENCE_TUNING.subject.cosineRaw})\n    card keywords: ${c.what.keywords.join(" ")}`);
    }
    if (pack) console.log(`  pack: art ${pack.art.length}, world ${pack.world.length}, sprites ${pack.sprites.length}, enemies ${pack.enemies.length}, bosses ${pack.bosses.length}, regions ${pack.regions.length}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
