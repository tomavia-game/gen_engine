/**
 * What a failed image call is booked at (code review 5, f6), and how an edit's input image is priced (f6c).
 * The provider is mocked; no request leaves the process.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { VirtualClock } from "../testing/fake";
import { RefusalError } from "../util/retry";
import { CostMeter, editEstimate, imageCost } from "./cost";
import { OpenAIProvider } from "./openai";
import { EDIT_IMAGE_IN_RATE_ESTIMATE, EDIT_IMAGE_IN_TOKENS_ESTIMATE, IMAGE_PRICES } from "./prices";
import { createModels, paidOnFailure } from "./router";
import type { ImageRequest, Usage } from "./types";

afterEach(() => vi.restoreAllMocks());

const req: ImageRequest = { label: "sprite:player", prompt: "a sprite", size: "1024x1024", quality: "medium", transparent: true, format: "png", timeoutMs: 60_000 };
const used: Usage = { tokensIn: 100, tokensOut: 1450, imageTokensOut: 1450, cachedIn: 0, cacheWrite: 0, images: 1 };

function models(meter = new CostMeter()) {
  return { meter, m: createModels({ env: {}, meter, clock: new VirtualClock(), warn: () => {} }) };
}

describe("a failed image call is booked at what was billed", () => {
  it("a refusal (the safety system's 400) is booked at nothing, asked once and not retried", async () => {
    const spy = vi.spyOn(OpenAIProvider.prototype, "image").mockRejectedValue(Object.assign(new Error("400 Your request was rejected by the safety system"), { status: 400 }));
    const { meter, m } = models();
    await expect(m.image(req)).rejects.toThrow(/safety/);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(meter.calls).toHaveLength(1);
    expect(meter.calls[0]).toMatchObject({ ok: false, usd: 0 });
    expect(paidOnFailure(new RefusalError("declined"))).toBeUndefined();
  });

  it("an error before generation (a server error, a dropped connection) is booked at nothing", () => {
    expect(paidOnFailure(Object.assign(new Error("500 internal"), { status: 500 }))).toBeUndefined();
    expect(paidOnFailure(new Error("fetch failed"))).toBeUndefined();
  });

  it("a response that was generated but carried no picture is booked at its usage", async () => {
    vi.spyOn(OpenAIProvider.prototype, "image").mockRejectedValue(Object.assign(new Error("sprite:player: image response had no data"), { usage: used }));
    const { meter, m } = models();
    await expect(m.image(req)).rejects.toThrow(/no data/);
    expect(meter.calls[0]!.ok).toBe(false);
    expect(meter.calls[0]!.usd).toBeCloseTo(imageCost("gpt-image-2.6-sunburst", used), 8);
    expect(meter.calls[0]!.usd).toBeGreaterThan(0);
  });

  it("a request our own time limit cut is booked at the per-image estimate, never at nothing", async () => {
    vi.spyOn(OpenAIProvider.prototype, "image").mockRejectedValue(Object.assign(new Error("Request was aborted."), { name: "APIUserAbortError" }));
    const { meter, m } = models();
    await expect(m.image(req)).rejects.toThrow(/aborted/);
    expect(meter.calls[0]!.usd).toBeCloseTo(IMAGE_PRICES["gpt-image-2.6-sunburst"]!.perImageFallback, 8);
    expect(meter.calls[0]!.note).toMatch(/estimate/);
  });

  it("a retried attempt is booked on its own row, and the slot still counts as made", async () => {
    const spy = vi.spyOn(OpenAIProvider.prototype, "image")
      .mockRejectedValueOnce(Object.assign(new Error("503 busy"), { status: 503 }))
      .mockResolvedValueOnce({ result: { bytes: new Uint8Array([1]), mime: "image/png" }, usage: used });
    const { meter, m } = models();
    await m.image(req);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(meter.calls.map((c) => [c.ok, c.usd > 0])).toEqual([[false, false], [true, true]]);
  });
});

describe("an edit's input image is priced by a named estimate, and the job says so", () => {
  const edit: Usage = { ...used, imageTokensIn: 400 };
  const price = IMAGE_PRICES["gpt-image-2.6-sunburst"]!;

  it("uses the input image tokens the response reports, at the estimated rate", () => {
    expect(price.imageIn).toBeUndefined();
    const plain = imageCost("gpt-image-2.6-sunburst", used);
    expect(imageCost("gpt-image-2.6-sunburst", edit) - plain).toBeCloseTo((400 * price.textIn * EDIT_IMAGE_IN_RATE_ESTIMATE) / 1e6, 10);
    expect(editEstimate("gpt-image-2.6-sunburst", edit)).toMatch(/rate assumed 2x/);
    expect(editEstimate("gpt-image-2.6-sunburst", used)).toBeUndefined();
  });

  it("an edit whose response reports no input image tokens is priced at the estimated count", () => {
    const unreported: Usage = { ...used, imageTokensIn: 0 };
    expect(imageCost("gpt-image-2.6-sunburst", unreported) - imageCost("gpt-image-2.6-sunburst", used)).toBeCloseTo((EDIT_IMAGE_IN_TOKENS_ESTIMATE * price.textIn * EDIT_IMAGE_IN_RATE_ESTIMATE) / 1e6, 10);
    expect(editEstimate("gpt-image-2.6-sunburst", unreported)).toMatch(/token count not reported/);
  });

  it("the job's cost notes say an edit was priced by estimate; a game without edits has no such note", () => {
    const meter = new CostMeter();
    meter.record({ label: "sprite:player", model: "gpt-image-2.6-sunburst", kind: "image", usage: used, ms: 1, ok: true });
    expect(meter.total().notes ?? []).toEqual([]);
    meter.record({ label: "state:player#hurt", model: "gpt-image-2.6-sunburst", kind: "image", usage: edit, ms: 1, ok: true });
    meter.record({ label: "state:boss:b#hurt", model: "gpt-image-2.6-sunburst", kind: "image", usage: edit, ms: 1, ok: true });
    expect(meter.total().notes).toEqual([expect.stringMatching(/image edit's input image was priced by estimate/)]);
  });

  it("the provider reads the input image tokens an edit's response reports", async () => {
    const p = new OpenAIProvider("x");
    vi.spyOn(p.client.images, "edit").mockResolvedValue({ data: [{ b64_json: Buffer.from([1, 2]).toString("base64") }], usage: { input_tokens: 450, output_tokens: 1450, input_tokens_details: { text_tokens: 50, image_tokens: 400 } } } as never);
    const r = await p.image("gpt-image-2.6-sunburst", { ...req, images: [{ mediaType: "image/png", base64: "AA==" }] });
    expect(r.usage).toMatchObject({ tokensIn: 50, imageTokensIn: 400, imageTokensOut: 1450 });
  });

  it("the provider attaches the usage of a response that carried no picture", async () => {
    const p = new OpenAIProvider("x");
    vi.spyOn(p.client.images, "generate").mockResolvedValue({ data: [], usage: { input_tokens: 100, output_tokens: 1450 } } as never);
    await expect(p.image("gpt-image-2.6-sunburst", req)).rejects.toMatchObject({ usage: { imageTokensOut: 1450 } });
  });
});
