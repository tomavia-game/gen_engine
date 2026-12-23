import { mkdtempSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { IntakeOutput, PipelineInput, PipelineOutput, ReferenceCard } from "@gen/spec";
import { CostMeter, runPipelineDetailed } from "@gen/pipeline";
import { intake as runIntakeWith } from "@gen/pipeline/stages/intake";
import type { Suite, SuiteContext, SuiteItem } from "../../suite";
import { METRICS } from "./metrics";
import { ITEMS, promptOf, SEED } from "./prompts";
import { answersById, makeHost } from "./host";
import { rawFromFailure, rawFromOutput, type FailureDetail, type GameRaw } from "./raw";
import { measure } from "./measure";
import { collect } from "./collect";
import { dryRaw } from "./dry";
import { itemInput, libraryIds, referencesFlag, refsDir, refsSaveDir, saveCard } from "./refs";

export async function runGame(ctx: SuiteContext, item: SuiteItem): Promise<{ raw: GameRaw; reference?: ReferenceCard }> {
  const p = promptOf(item.id);
  const env = { ...ctx.env, PIPELINE_NO_IMAGES: "1" };
  const assetsDir = mkdtempSync(path.join(tmpdir(), "evals-games-"));
  const refStats = { offered: 0 };
  const host = makeHost(env, ctx.repo, assetsDir, refStats);
  const refs = (reuse?: PipelineOutput["reuse"]): Pick<GameRaw, "references"> => {
    const dir = refsDir(env);
    return { references: { mode: referencesFlag(env), library: dir ? libraryIds(dir).length : 0, offered: refStats.offered, ...(reuse ? { reuse: { games: reuse.games, art: reuse.art, sprites: reuse.sprites, combinations: reuse.combinations, lines: reuse.lines } } : {}) } };
  };
  const meter = new CostMeter();
  const intakeMeter = new CostMeter();
  const t0 = ctx.now();
  let intake: IntakeOutput | undefined;
  const base = () => ({
    prompt: p.prompt, answers: p.answers, seed: SEED, seconds: (ctx.now() - t0) / 1000, usd: meter.usd + intakeMeter.usd,
    ...(intake ? { intake } : {}), calls: [...intakeMeter.calls, ...meter.calls], meterNotes: [...intakeMeter.notes, ...meter.notes],
  });
  try {
    intake = await runIntakeWith(p.prompt, host, { meter: intakeMeter });
    if (!intake.ok) return { raw: { ...rawFromFailure(base(), `refused: ${intake.refusal ?? "no reason given"}`), ...refs() } };
    const input: PipelineInput = { jobId: `evals-${item.id}`, gameId: `evals-${item.id}`, prompt: p.prompt, answers: answersById(intake.state, p.answers), intake: intake.state, seed: SEED };
    const { output, debug } = await runPipelineDetailed(input, host, { meter, log: (l) => ctx.log(`[${item.id}] ${l}`) });
    return { raw: { ...rawFromOutput(base(), output, debug), ...refs(output.reuse) }, ...(output.reference ? { reference: output.reference } : {}) };
  } catch (err) {
    const e = err as Error & { detail?: FailureDetail };
    return { raw: { ...rawFromFailure(base(), `${e?.name ?? "Error"}: ${String(e?.message ?? err)}`, e?.detail), ...refs() } };
  } finally {
    await rm(assetsDir, { recursive: true, force: true }).catch(() => {});
  }
}

export const suite: Suite = {
  id: "games",
  title: "Whole games",
  about: "Five fixed prompts (a side-view platformer, a top-view adventure, an open-world city, an open-world survival game and a setting the art library is thin on) made into whole games by each model line-up, the way the site makes them, with image generation off. Measured from what the pipeline reports and from the built game (a game that did not ship can be the engine's fault rather than the line-up's; see the limits): did a verified game ship, how long and how much, how verification went, bugs before repair, what was cut, text problems, schema slips, art slots and the world's visual complexity.",
  subjectKind: "lineup",
  defaultReps: 3,
  seeds: [SEED],
  items: ITEMS,
  metrics: METRICS,
  limits: [
    "\"Verified game shipped\" does not measure the models alone: a game that did not ship is the build stopping instead of shipping a stub, and the cause can lie in the engine as well as in what the models wrote. Read the error of each game that did not ship before reading a difference between line-ups; a failure known to be the engine's carries the flag cause: engine.",
    "Whole games vary a lot between runs of the same prompt on the same models (three runs of the same ten prompts with Claude shipped 8, 9 and 10 of 10 in docs/STATUS.md), so a difference of one game is noise. Three repetitions per prompt by default.",
    "Fewer prompts with three repetitions beat all five prompts once: the lead runs a subset of the prompts (chosen with --items) three times each rather than every prompt once, so a ranked number has a spread behind it. The prompts not run are named in the run's limits.",
    "Image generation is off: art comes only from the library, so the numbers show the text models and the library, not generated sprites.",
    "No visual check and no screenshots: nothing here looks at the game in a browser, so draw calls and how the game reads on screen are not measured; visual complexity counts assets, decor and entity kinds in code.",
    "Bugs before repair are counted from the game as written, checked statically again after the run, plus the errors the first playtest run listed (it lists at most three); when a model repair round ran before the playtests, only the repaired text is kept by the pipeline, so the count is a lower bound for that game.",
    "SubQ Savant runs under a longer deadline and call caps (about 1.8 times the deadline, docs/PIPELINE.md), so its seconds are not held to the same limit as the other line-ups.",
    "Dollars are the pipeline's metered list prices for intake and generation; models without a list price use their tier's fallback price and are marked estimated.",
  ],
  concurrency: () => 1,
  inputOf: (item, env) => itemInput(item, env),
  async run(ctx, item, rep) {
    refsSaveDir(ctx.env);
    const { raw, reference } = ctx.dry ? { raw: await dryRaw(promptOf(item.id), ctx.repo), reference: undefined } : await runGame(ctx, item);
    if (reference) raw.referenceCard = (await saveCard(ctx, item, rep, reference)).gameId;
    await ctx.saveRaw(`${item.id}--rep${rep}.json`, JSON.stringify(raw, null, 1) + "\n");
    const env = { ...ctx.env, PIPELINE_NO_IMAGES: "1" };
    return collect(raw, await measure(raw, env));
  },
};
