/**
 * The "games" suite: whole games per model line-up. Each item is one fixed prompt run the way the
 * server runs a job (intake, then `runPipelineDetailed`), images off so the text line-up is what is
 * measured. Everything measured comes from what the pipeline reports plus engine code run again on
 * the result (collect.ts, measure.ts). A game that fails is an item with ok false, never a crash.
 */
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

/**
 * Runs one prompt for real. Never throws for a game that fails: the failure is the record. The game's own
 * reference card, when it left one, is returned beside the record (the caller saves it: saveCard in refs.ts).
 */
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
    "\"Verified game shipped\" is not a measured difference between line-ups: a game that did not ship is the build stopping instead of shipping a stub, and the cause can lie in the engine as well as in what the models wrote. The three side-view games the OpenAI line-up did not ship (flag cause: engine) were replayed without a model by the regional stream: docs/feedback/streams/l-regional.md, under \"Stream A's three failed side-view games: what stopped each\" (the longer entry is in docs/study/ROOT-CAUSES.md). What that shows: the climbs the failure sentence named were the cause in none of the three. Common to all three was a check (inject.gate_leaks) on a generated key door the player can get over: the model locked the way into the last place with a key and also placed a door for the same key, the side-view generator builds that door as a gate tower measured from the doorway's floor, and beside higher ground the player can go over it. The Milestone 1 repair ladder answered with cuts that could not mend it. Repetition 1 also had a gate on a flag only a conversation choice sets; repetition 3 also stalls on its first world for a reason that is not settled. Milestone 2 changes the check and the ladder (such a door is opened and the creator is told; a place is rebuilt gentler before anything is cut), and on that code the three records replay to shipped games with four of four places; the generator's gate tower is not changed yet. These are replays, not new builds: the prompt has not been built again with models, so nothing here is measured again. Why the Claude line-up's side-view games shipped is not known: no record of them was read; the fault depends on whether the model writes a door for a key that already locks the way and on the ground beside that door, and either can differ between line-ups. So \"Verified game shipped\" and \"Finished\" are shown and not ranked for these two line-ups, and the suite shows no proven difference between them on shipping. The earlier single runs, which shipped stubs, are not comparable with the ranked ones on this column.",
    "Whole games vary a lot between runs of the same prompt on the same models (three runs of the same ten prompts with Claude shipped 8, 9 and 10 of 10 in docs/STATUS.md), so a difference of one game is noise. Three repetitions per prompt by default.",
    "Fewer prompts with three repetitions beat all five prompts once: the lead runs a subset of the prompts (chosen with --items) three times each rather than every prompt once, so a ranked number has a spread behind it. The prompts not run are named in the run's limits.",
    "Image generation is off: art comes only from the library, so the numbers show the text models and the library, not generated sprites.",
    "No visual check and no screenshots: nothing here looks at the game in a browser, so draw calls and how the game reads on screen are not measured; visual complexity counts assets, decor and entity kinds in code.",
    "Bugs before repair are counted from the game as written, checked statically again after the run, plus the errors the first playtest run listed (it lists at most three); when a model repair round ran before the playtests, only the repaired text is kept by the pipeline, so the count is a lower bound for that game.",
    "SubQ Savant runs under a longer deadline and call caps (about 1.8 times the deadline, docs/PIPELINE.md), so its seconds are not held to the same limit as the other line-ups.",
    "Dollars are the pipeline's metered list prices for intake and generation; models without a list price use their tier's fallback price and are marked estimated.",
  ],
  // One game at a time: open worlds hold the process in playtests for minutes and use a lot of memory.
  concurrency: () => 1,
  // The reference switch and library are part of what decides a game (refs.ts); unset, the hash is as before.
  inputOf: (item, env) => itemInput(item, env),
  async run(ctx, item, rep) {
    refsSaveDir(ctx.env); // refuses a run that would write into its own library
    const { raw, reference } = ctx.dry ? { raw: await dryRaw(promptOf(item.id), ctx.repo), reference: undefined } : await runGame(ctx, item);
    if (reference) raw.referenceCard = (await saveCard(ctx, item, rep, reference)).gameId;
    await ctx.saveRaw(`${item.id}--rep${rep}.json`, JSON.stringify(raw, null, 1) + "\n");
    const env = { ...ctx.env, PIPELINE_NO_IMAGES: "1" };
    return collect(raw, await measure(raw, env));
  },
};
