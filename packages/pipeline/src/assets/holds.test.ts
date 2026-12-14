/**
 * The cost hold of an image in flight (code review 5, f6; stream B review items c1 and c2), on the real asset
 * stage with a fake image provider:
 * - c1: the hold is at least what the call it covers can cost, by kind of image (the 1536x1024 title card costs
 *   more than a 1024 sprite; an edit sends an input picture too), priced from the prices table;
 * - c2: every path from taking an image to its call settling releases the hold, whatever step throws or rejects
 *   (the library, the hero pick, the model call itself, storing the picture, the progress update).
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import type { BriefOut } from "../authoring/schemas";
import type { Run } from "../stages/context";
import { CostMeter, imageCost, imageHoldUsd, imageOutTokens } from "../providers/cost";
import { EDIT_IMAGE_IN_TOKENS_ESTIMATE, IMAGE_PRICES } from "../providers/prices";
import { RefusalError, TimeoutError } from "../util/retry";
import type { ImageRequest, Usage } from "../providers/types";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost, fakePng } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { AssetJob, IMAGE_CALLS, imageHold } from "./resolve";
import { entitySlots } from "./slots";

const spec: GameSpec = FIXTURES.side_emberwake!;
const brief = { titleCard: "A lamplighter on a rooftop at dusk.", fantasy: "", twist: "", tone: "warm", player: { lookTags: "small fox lamplighter, red scarf" }, regions: [] } as unknown as BriefOut;

/** What one picture of this size really books at medium quality: the measured 1024 count (fake.ts) scaled by area. */
const realUsage = (req: Pick<ImageRequest, "size" | "images">): Usage => {
  const [w, h] = req.size.split("x").map(Number) as [number, number];
  return { tokensIn: 100, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 1, imageTokensOut: Math.round((1450 * w * h) / (1024 * 1024)), ...(req.images?.length ? { imageTokensIn: 0 } : {}) };
};

function setup(env: Record<string, string>, opts: { image?: (req: ImageRequest, real: (r: ImageRequest) => Promise<{ bytes: Uint8Array; mime: string }>) => Promise<{ bytes: Uint8Array; mime: string }>; host?: (h: ReturnType<typeof fakeHost>["host"]) => void } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter, {});
  // The picture is booked at its size's real usage, not the fake's one 1024 figure.
  const real = async (req: ImageRequest) => {
    meter.record({ label: req.label, model: "gpt-image-2.6-sunburst", kind: "image", usage: realUsage(req), ms: 1, ok: true });
    return { bytes: fakePng(64, 64), mime: `image/${req.format}` };
  };
  models.image = (req) => (opts.image ? opts.image(req, real) : real(req));
  const { host } = fakeHost({ manifest: libraryManifest, env });
  opts.host?.(host);
  const logs: string[] = [];
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: (l: string) => logs.push(l), progress: async () => {},
  } as unknown as Run;
  return { run, meter, job: new AssetJob(run), logs };
}

describe("c1: the hold covers what the call can cost", () => {
  it("for each kind of image, at every known image model, with the prompt and edit input the table assumes", () => {
    for (const [kind, call] of Object.entries(IMAGE_CALLS)) {
      const edit = "edit" in call && call.edit;
      for (const model of Object.keys(IMAGE_PRICES)) {
        // A long prompt (500 tokens), the picture's output tokens, and for an edit the input picture as reported or estimated.
        for (const imageTokensIn of edit ? [0, EDIT_IMAGE_IN_TOKENS_ESTIMATE] : [undefined]) {
          const u: Usage = { tokensIn: 500, tokensOut: 0, cachedIn: 0, cacheWrite: 0, images: 1, imageTokensOut: imageOutTokens(call), ...(imageTokensIn !== undefined ? { imageTokensIn } : {}) };
          expect(imageHold(kind as keyof typeof IMAGE_CALLS), `${kind} at ${model}`).toBeGreaterThanOrEqual(imageCost(model, u));
        }
        expect(imageHold(kind as keyof typeof IMAGE_CALLS)).toBeGreaterThanOrEqual(IMAGE_PRICES[model]!.perImageFallback);
      }
    }
    // The wide card holds more than a square sprite, and an edit more than a plain sprite.
    expect(imageHold("titlecard")).toBeGreaterThan(imageHold("sprite"));
    expect(imageHold("edit")).toBeGreaterThan(imageHold("sprite"));
    // The derivation, written down: 600 prompt tokens at $5/M, 1,500 or 2,250 image tokens at $30/M, an edit's 1,500 input tokens at $10/M.
    expect(imageHold("sprite")).toBeCloseTo(0.048, 6);
    expect(imageHold("titlecard")).toBeCloseTo(0.0705, 6);
    expect(imageHold("edit")).toBeCloseTo(0.063, 6);
    expect(imageHoldUsd({ size: "1536x1024", quality: "medium" })).toBe(imageHold("titlecard"));
  });

  it("a title card is not started when what is left of the cap cannot pay for a 1536x1024 picture (the old flat $0.06 did)", async () => {
    const titleCost = imageCost("gpt-image-2.6-sunburst", realUsage({ size: "1536x1024" }));
    expect(titleCost).toBeGreaterThan(0.06);
    const cap = 0.064;
    const { job, meter } = setup({ MAX_USD_PER_GAME: String(cap) });
    job.startTitleCard(brief);
    await job.titleCard;
    expect(meter.usd).toBeLessThanOrEqual(cap);
    expect(meter.calls.filter((c) => c.label === "titlecard")).toHaveLength(0);
    // A sprite still fits under the same cap.
    expect(job.takeImage()).toBe(true);
  });
});

describe("c2: a hold is released on every path", () => {
  const titleCases: [string, Parameters<typeof setup>[1]][] = [
    ["the library throws before any promise", { host: (h) => void (h.loadLibrary = () => { throw new Error("bucket gone"); }) }],
    ["the library rejects", { host: (h) => void (h.loadLibrary = () => Promise.reject(new Error("bucket gone"))) }],
    ["the image call throws before any promise", { image: () => { throw new Error("bad request built"); } }],
    ["the image call is refused", { image: () => Promise.reject(new RefusalError("refused")) }],
    ["the image call times out", { image: () => Promise.reject(new TimeoutError("titlecard", 90000)) }],
    ["storing the picture rejects", { host: (h) => void (h.putAsset = () => Promise.reject(new Error("put failed"))) }],
  ];
  for (const [name, opts] of titleCases) {
    it(`title card: ${name}`, async () => {
      const { job, meter } = setup({ MAX_USD_PER_GAME: "1" }, opts);
      job.startTitleCard(brief);
      // It never rejects (finish() awaits it): no URL when the card could not be made, else the card made without the library.
      await job.titleCard;
      expect(meter.reserved).toBe(0);
    });
  }

  it("title card: the progress update rejects after the picture is stored", async () => {
    const { job, meter, run } = setup({ MAX_USD_PER_GAME: "1" });
    run.progress = () => Promise.reject(new Error("progress failed"));
    job.startTitleCard(brief);
    await expect(job.titleCard).resolves.toBeUndefined();
    expect(meter.reserved).toBe(0);
  });

  it("title card: a call that never went out gives its image back to the count cap", async () => {
    const { job } = setup({ MAX_IMAGES_PER_GAME: "1" }, { host: (h) => void (h.loadLibrary = () => { throw new Error("bucket gone"); }) });
    job.startTitleCard(brief);
    await job.titleCard;
    expect(job.imagesUsed).toBe(0);
    expect(job.takeImage()).toBe(true);
  });

  it("sprite: the image call throws before any promise", async () => {
    const { job, meter } = setup({}, { image: () => { throw new Error("bad request built"); } });
    const need = entitySlots(spec).find((n) => n.key === "player")!;
    expect(job.takeImage()).toBe(true);
    expect(meter.reserved).toBeGreaterThan(0);
    const made = await job.generateNow(spec, [need]);
    expect(made.size).toBe(0);
    expect(meter.reserved).toBe(0);
  });

  it("sprite: storing fails after the call: released once, and a title card still in flight keeps its own hold", async () => {
    let open!: () => void;
    const gate = new Promise<void>((r) => (open = r));
    const { job, meter } = setup({}, {
      host: (h) => void (h.putAsset = (_g, name) => (name === "titlecard.jpg" ? Promise.resolve("https://cdn.example/t.jpg") : Promise.reject(new Error("put failed")))),
      image: async (req, real) => (req.label === "titlecard" ? gate.then(() => real(req)) : real(req)),
    });
    job.startTitleCard(brief);
    const needs = entitySlots(spec).filter((n) => n.genPriority > 0).slice(0, 2);
    for (const _ of needs) expect(job.takeImage()).toBe(true);
    await job.generateNow(spec, needs);
    expect(meter.reserved).toBeCloseTo(imageHold("titlecard"), 9);
    open();
    await job.titleCard;
    expect(meter.reserved).toBe(0);
  });
});
