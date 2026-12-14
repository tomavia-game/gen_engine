/**
 * One edit item of the image-gen suite: the product's state-picture call, measured.
 *
 * The request goes through the product's own function, `editImage` in `@gen/pipeline/visuals/stateImages`
 * (its prompt builder `statePrompt`, size, quality, transparent background, PNG output, the base file as the
 * edit's input), with a minimal `Run` around the suite's metered router. The model under test reaches it the
 * way it reaches every pipeline image call: the subject's env sets `MODEL_IMAGE` and `MODEL_IMAGE_FAST`, and
 * `ctx.models` builds the router from that env. A dry run's router answers with `syntheticEdit`.
 */
import { CostMeter } from "@gen/pipeline";
import { IMAGE_PRICES } from "@gen/pipeline/providers/prices";
import type { Run } from "@gen/pipeline/stages/context";
import { Deadline, realClock, type Clock } from "@gen/pipeline/util/clock";
import { editImage } from "@gen/pipeline/visuals/stateImages";
import type { ItemOutcome, SuiteContext } from "../../suite";
import { EDIT_SPEC, baseFile, earnedOf, type Edit } from "./edits";
import { loadProductCheck, measureEdit } from "./edit-measure";
import { sampleWebp } from "./measure";
import { syntheticEdit } from "./synthetic";

/**
 * Thin parts gained (limbGain) from which an edit is flagged `limbSuspect`; see the suite's limits. A noisy hint, not
 * a verdict: the flag stays on each item and repetition and is never summed into a per-item or per-model verdict.
 */
export const LIMB_SUSPECT = 2;

const frozen: Clock = { now: () => 0, sleep: async () => {} };

/** Validity columns of an edit that produced no picture. */
const FAILED = { checksPassed: 0, editsPassed: 0, keptBase: 0, backgroundOk: 0, sliceOk: 0, boundsOk: 0, usablePerImage: 0 };

export async function runEdit(ctx: SuiteContext, edit: Edit, rep: number): Promise<ItemOutcome> {
  const model = ctx.subject.models.model!;
  const tag = `${edit.id}-r${rep}`;
  const file = baseFile(edit.base);
  const meter = new CostMeter();
  const models = ctx.models(meter, { image: async (req) => ({ bytes: await syntheticEdit(Buffer.from(req.images![0]!.base64, "base64")), mime: "image/png" }) });
  const clock = ctx.dry ? frozen : realClock;
  const failures: string[] = [];
  const run = {
    models, meter, clock, deadline: new Deadline(clock, 15 * 60_000), timings: {},
    log: (line: string) => { failures.push(line); ctx.log(line); },
  } as unknown as Run;
  const check = await loadProductCheck();
  const flags: Record<string, string> = { kind: "edit", base: edit.base.assetId, frame: edit.frame, stateCheck: check ? "product" : "independent" };

  const png = await editImage(run, EDIT_SPEC, earnedOf(edit), file);
  const call = meter.calls.filter((c) => c.kind === "image").at(-1);
  const usd = meter.usd;
  if (ctx.dry) flags.priceSource = "dry";
  else if (call) flags.priceSource = `${model in IMAGE_PRICES ? "list" : "fallback:gpt-image-2.6-sunburst"}${call.usage.tokensIn || call.usage.imageTokensOut ? "" : ":per-image"}`;
  const seconds = call?.ok ? Math.round(call.ms / 10) / 100 : 0;

  if (!png) {
    const msg = failures.join(" ").slice(0, 500) || "no image";
    flags.failure = /safety|policy|rejected|moderation/i.test(msg) ? "refused" : /HTTP 400|400/.test(msg) ? "bad_request" : "error";
    return { ok: false, usd, metrics: { ...FAILED }, flags, error: msg };
  }
  await ctx.saveRaw(`${tag}/raw.png`, png);
  let measured;
  try {
    measured = await measureEdit(png, file, check);
  } catch (e) {
    return { ok: false, usd, metrics: { ...FAILED, generationSeconds: seconds }, flags: { ...flags, failure: "unreadable" }, error: `unreadable image: ${(e as Error).message}` };
  }
  const pass = measured.ok ? 1 : 0;
  // keptBase: the measured checks alone (edit.keptBase); usablePerImage and checksPassed keep the item's verdict for old readers.
  const metrics: Record<string, number> = { ...measured.metrics, checksPassed: pass, editsPassed: pass, keptBase: measured.independentOk ? 1 : 0, usablePerImage: pass, generationSeconds: seconds };
  if (pass) {
    metrics.usdPerUsable = Math.round(usd * 1e6) / 1e6;
    metrics.secondsPerUsable = seconds;
  }
  if (measured.problems.length) flags.problems = measured.problems.join("; ");
  // Not part of the pass (edit-measure.ts): two or more thin parts gained is what the one limb-growing edit seen so far showed.
  if ((measured.metrics.limbGain ?? 0) >= LIMB_SUSPECT) flags.limbSuspect = `${measured.metrics.limbGain} thin parts more than the base`;
  if (measured.product?.rejected) flags.stateCheckRejected = measured.product.rejected.slice(0, 300);
  const sample = await ctx.saveSample(`${tag}.webp`, await sampleWebp(measured.preview));
  const tally: Record<string, number> = {};
  for (const p of measured.problems) tally[p] = (tally[p] ?? 0) + 1;
  return {
    ok: measured.ok,
    usd,
    metrics,
    flags,
    ...(measured.problems.length ? { tallies: { problems: tally } } : {}),
    samples: [sample],
    ...(measured.ok ? {} : { error: `edit checks failed: ${measured.problems.join("; ") || "no output"}`.slice(0, 500) }),
  };
}
