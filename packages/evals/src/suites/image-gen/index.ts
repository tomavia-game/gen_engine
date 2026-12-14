/**
 * image-gen: image models making game art through the library's own code path.
 *
 * Each brief is a `Job` of the library's shape (briefs.ts). A real run sends the request the library
 * sends, with the library's `ImageClient` (same body, retries and usage accounting; its spend ledger
 * goes to the run's raw folder, never to `library/`), then processes the picture with the library's
 * `processJobImage` and measures it (measure.ts). Nothing is written to `library/`. A dry run draws a
 * deterministic stand-in picture (synthetic.ts) and runs the same processing and measurements.
 *
 * Six more items are state-picture EDITS (edits.ts): a fixed base sprite in, the same character in its hurt or
 * wind-up pose out, through the product's own `editImage` (edit-run.ts), measured by edit-measure.ts.
 */
import { ImageClient, SpendLedger, type ImageRequest, type ImageUsage, type Job } from "@gen/assets";
import { imageCost } from "@gen/pipeline/providers/cost";
import { IMAGE_PRICES } from "@gen/pipeline/providers/prices";
import type { ItemOutcome, Suite, SuiteContext, SuiteItem } from "../../suite";
import { BRIEFS, briefInput, type Brief } from "./briefs";
import { measureImage, sampleWebp } from "./measure";
import { METRICS } from "./metrics";
import { syntheticImage } from "./synthetic";
import { EDITS, editInput } from "./edits";
import { productCheckPresent } from "./edit-measure";
import { runEdit } from "./edit-run";

/** No single image costs anything near this; it stops a runaway retry loop, not a normal request. */
const PER_IMAGE_CAP_USD = 1;

const OPAQUE_NOTE = "sent without background: transparent (the model rejects it); the prompt still asks for a transparent background";

/**
 * Per-model departures from the library's request, recorded on every item as the `request` flag so a
 * changed request is never silent. gpt-image-2 answers `background: "transparent"` with HTTP 400
 * ("Transparent background is not supported for this model", checked 2026-12-14), so it is asked for
 * an opaque picture and the library's background checks judge what comes back. Any other model that
 * gives the same answer is retried the same way at run time (a 400 is not billed).
 */
const REQUEST_ADJUST: Record<string, { change: (r: ImageRequest) => ImageRequest; note: string }> = {
  "gpt-image-2": { change: (r) => ({ ...r, transparent: false }), note: OPAQUE_NOTE },
};
const NO_TRANSPARENCY = /transparent background is not supported/i;

/** Dollars for one image at the pipeline's list prices; models without a price entry are charged as the main image model. */
export function priceImage(model: string, u: ImageUsage): { usd: number; source: string } {
  const imageOut = u.output_tokens_details?.image_tokens ?? u.output_tokens ?? 0;
  const tokensIn = u.input_tokens ?? 0;
  const usd = imageCost(model, { tokensIn, tokensOut: u.output_tokens ?? 0, imageTokensOut: imageOut, cachedIn: 0, cacheWrite: 0, images: 1 });
  const listed = model in IMAGE_PRICES;
  const source = `${listed ? "list" : "fallback:gpt-image-2.6-sunburst"}${tokensIn || imageOut ? "" : ":per-image"}`;
  return { usd, source };
}

/** Validity columns of an item that produced no picture: zeros, so a failure counts against validity. */
function failedMetrics(job: Job): Record<string, number> {
  const m: Record<string, number> = { checksPassed: 0, sliceOk: 0, boundsOk: 0, backgroundOk: 0, framesOk: 0, usablePerImage: 0 };
  if (job.type !== "texture") m.backgroundClean = 0;
  if (job.type === "texture" || job.type === "backdrop") m.seamOk = 0;
  return m;
}

async function generate(ctx: SuiteContext, job: Job, tag: string): Promise<{ png?: Uint8Array; usd: number; seconds: number; flags: Record<string, string>; error?: string }> {
  const model = ctx.subject.models.model!;
  if (ctx.dry) return { png: await syntheticImage(job, model), usd: 0, seconds: 0, flags: { priceSource: "dry" } };
  // A fresh ledger per request in the run's raw folder: the library's ledger and spend cap are never touched.
  const ledger = new SpendLedger(await ctx.saveRaw(`${tag}/requests.jsonl`, ""));
  const client = new ImageClient({ ledger, cap: PER_IMAGE_CAP_USD, retries: 2, concurrency: 1, apiKey: ctx.env.OPENAI_API_KEY ?? "proxy-injected", log: ctx.log });
  const adjust = REQUEST_ADJUST[model];
  let req: ImageRequest = { model, prompt: job.prompt, size: job.size, quality: job.quality, transparent: job.type !== "texture" };
  const flags: Record<string, string> = {};
  if (adjust) {
    req = adjust.change(req);
    flags.request = adjust.note;
  }
  try {
    const res = await client.generate(req, job.id).catch((e: unknown) => {
      if (!req.transparent || !NO_TRANSPARENCY.test(String((e as Error)?.message))) throw e;
      req = { ...req, transparent: false };
      flags.request = OPAQUE_NOTE;
      return client.generate(req, job.id);
    });
    const { usd, source } = priceImage(model, res.usage);
    return { png: res.png, usd, seconds: res.seconds, flags: { ...flags, priceSource: source } };
  } catch (e) {
    // Failed requests are normally not billed; whatever usage the API did report is in the ledger.
    const msg = String((e as Error)?.message ?? e);
    return { usd: ledger.total, seconds: 0, flags: { ...flags, priceSource: "ledger", failure: /safety|policy|rejected/i.test(msg) ? "refused" : /HTTP 400/.test(msg) ? "bad_request" : "error" }, error: msg.slice(0, 500) };
  }
}

async function runBrief(ctx: SuiteContext, brief: Brief, rep: number): Promise<ItemOutcome> {
  const model = ctx.subject.models.model!;
  const job = brief.job(model);
  const tag = `${brief.id}-r${rep}`;
  const gen = await generate(ctx, job, tag);
  const flags: Record<string, string> = { jobType: job.type, kind: brief.kind, size: job.size, quality: job.quality, ...gen.flags };
  if (!gen.png) {
    return { ok: false, usd: gen.usd, metrics: failedMetrics(job), flags, error: gen.error ?? "no image" };
  }
  await ctx.saveRaw(`${tag}/raw.png`, gen.png);
  let measured;
  try {
    measured = await measureImage(gen.png, job, brief);
  } catch (e) {
    // An image the library's decoder cannot even read is unusable: a model failure, not a harness crash.
    return { ok: false, usd: gen.usd, metrics: { ...failedMetrics(job) }, flags: { ...flags, failure: "unreadable" }, error: `unreadable image: ${(e as Error).message}` };
  }
  for (const o of measured.outputs) await ctx.saveRaw(`${tag}/${o.asset.id}.webp`, o.file);
  const metrics: Record<string, number> = { ...measured.metrics, generationSeconds: Math.round(gen.seconds * 100) / 100 };
  if (measured.usable) {
    metrics.usdPerUsable = Math.round((gen.usd / measured.usable) * 1e6) / 1e6;
    metrics.secondsPerUsable = Math.round((gen.seconds / measured.usable) * 1e3) / 1e3;
  }
  const sample = await ctx.saveSample(`${tag}.webp`, await sampleWebp(measured.preview));
  if (measured.hard.length) flags.problems = measured.hard.join("; ").slice(0, 300);
  return {
    ok: measured.checksPassed,
    usd: gen.usd,
    metrics,
    flags,
    ...(Object.keys(measured.tallies).length ? { tallies: measured.tallies } : {}),
    samples: [sample],
    ...(measured.checksPassed ? {} : { error: `library checks failed: ${measured.hard.join("; ") || "no output"}`.slice(0, 500) }),
  };
}

export const suite: Suite = {
  id: "image-gen",
  title: "Creating visuals with image models",
  about: "Nine fixed art briefs, one per library category, made through the library's own prompts, image client and processing (slicing, trimming, background, seams), and six state-picture edits (three fixed sprites, each edited into its hurt and wind-up pose through the product's own edit call). The columns come in two blocks that are never mixed or ranked together: the sheets (dollars and seconds per usable sprite, the share that passes the library's checks, visual complexity at game scale, consistency across the frames of one subject, distance to the library's palette, judged style, readability and faithfulness) and the edits (whether an edit kept the outline and palette of its input, whether the judges accept it as the same character, the share usable on both counts, seconds and dollars per edit).",
  subjectKind: "image",
  defaultReps: 3,
  seeds: [],
  items: [
    ...BRIEFS.map((b): SuiteItem => ({ id: b.id, label: b.label, input: briefInput(b) })),
    ...EDITS.map((e): SuiteItem => ({ id: e.id, label: e.label, input: editInput(e) })),
  ],
  metrics: METRICS,
  limits: [
    "One image per brief, three repetitions per model by default: three pictures per brief still let a single unlucky or lucky picture move a model's numbers, which the spread across repetitions shows.",
    "Nine briefs, one per library category; results may not hold for other subjects or kinds of art.",
    "A real library run regenerates a rejected image up to twice; here every image gets one attempt, so validity is the first-try pass rate.",
    "Animation is not judged: frame consistency compares sizes, colours and foot lines, not whether the poses read as the asked actions or face the right way.",
    "Visual complexity counts detail at game scale; it is not quality, and more detail is not better art.",
    "Palette distance compares colour statistics with a sample of at most 60 library assets of the same kind; it cannot tell a fitting new colour scheme from a wrong one.",
    "Dollars use the pipeline's price table; models without an entry are priced as gpt-image-2.6-sunburst (see the priceSource flag).",
    "Style fit, readability and faithfulness to the brief are not measured in code; those are judged columns, when present.",
    "State-picture edits: three base sprites (a knight hero, an inkpot enemy with almost no legs, a wolf), each in the two poses the product makes (hurt and wind-up), one picture per repetition. Results may not hold for other bodies or poses.",
    "Sheets and edits are separate blocks: every sheet column (checksPassed, complexity, dollars and seconds, the judged columns) is computed over the nine sheet briefs only, so models that cannot edit are compared on the same nine items; the edit columns (ids starting with edit.) cover the six edits only, for the models that can edit.",
    "The edit measures are proxies, not a likeness judgement: size, shape and foot line against the base, colour histograms, and the share of changed pixels (edit.keptBase). Whether the edit is still the same character is the judges' verdict (edit.judgedSameCharacter), and an edit counts as usable only when both hold (edit.usable). The limb proxies (solidityRatio, limbGain, flag limbSuspect at two or more thin parts gained) are a noisy hint and decide nothing: in the ranked runs the flag fired on 9 of 18 Flare edits and 6 of 18 Sunburst edits, heroes and wolves included; what told the limb-growing inkpots apart was the judges.",
    productCheckPresent()
      ? "Edits in this run were scored by the product's own state-picture check (checkStateImage, flag stateCheck: product); an edit that hands the input back unchanged fails as well."
      : "Edits in this run were scored by the suite's independent checks (flag stateCheck: independent): the product's checkStateImage was not in the tree when it ran.",
    "Edits are sent exactly as the product sends them (transparent background asked for); a model that refuses a transparent background fails the edit items instead of being asked again without it.",
  ],
  concurrency: () => 3,
  run: (ctx, item, rep) => {
    const edit = EDITS.find((e) => e.id === item.id);
    return edit ? runEdit(ctx, edit, rep) : runBrief(ctx, BRIEFS.find((b) => b.id === item.id)!, rep);
  },
};
