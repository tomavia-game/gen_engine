/**
 * What images cost the game (code review 5, f6) and what a state image must pass before use (f7), on the real
 * asset stage with a fake image provider:
 * - an image's estimated cost is held from when it is taken until its call settles, so images started together
 *   cannot pay past the dollar cap;
 * - an image that was generated and then failed in our own processing is booked at what it cost;
 * - the edit call says the sprite file's real type;
 * - a state image that fails its checks is not written and the report says why.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle, GameSpec } from "@gen/spec";
import { blank, encodePng } from "@gen/assets/raster";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import type { ImageRequest } from "../providers/types";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost, fakePng } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { AssetJob, imageHold, takeHold } from "../assets/resolve";
import { entitySlots } from "../assets/slots";
import { actOnPlan, planReport, startStateImages } from "./act";
import { editImage, imageType, type EarnedImage } from "./stateImages";

const side = FIXTURES.side_emberwake!;
const odd: GameSpec = {
  ...side,
  player: { ...side.player, look: { tags: "zorblax quinthorpe glimmerwump" } },
  bosses: side.bosses.map((b) => ({ ...b, look: { tags: "vormuldrax ploonquist" } })),
};

function setup(env: Record<string, string>, opts: { latency?: Record<string, number>; answer?: (req: ImageRequest) => Promise<Uint8Array> | undefined } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(odd, clock, meter, { latency: opts.latency ?? {} });
  const requests: ImageRequest[] = [];
  const image = models.image.bind(models);
  models.image = async (req) => {
    requests.push(req);
    const r = await image(req);
    const bytes = await opts.answer?.(req);
    return bytes ? { ...r, bytes } : r;
  };
  const { host } = fakeHost({ manifest: libraryManifest, env });
  const logs: string[] = [];
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: (l: string) => logs.push(l), progress: async () => {},
  } as unknown as Run;
  return { run, meter, requests, job: new AssetJob(run), logs };
}

/** What the fake provider books for one image (fake.ts: 100 text tokens in, 1450 image tokens out). */
const FAKE_IMAGE_USD = (100 * 5 + 1450 * 30) / 1e6;

describe("the dollar cap holds for images in flight (f6)", () => {
  it("each image taken holds its estimate: the takes stop before the cap, not at the count cap", () => {
    const { job, meter } = setup({ MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "0.13" });
    let taken = 0;
    while (job.takeImage()) taken++;
    // Before: every take saw $0 spent and the count cap (12) was the only limit.
    // A sprite's take holds the picture and its judge (m2 item 2d); each part is released when it settles.
    expect(taken).toBe(Math.floor(0.13 / takeHold("sprite")));
    expect(meter.reserved).toBeCloseTo(taken * takeHold("sprite"), 6);
    for (let i = 0; i < taken; i++) job.settleImage();
    expect(meter.reserved).toBeCloseTo(taken * (takeHold("sprite") - imageHold("sprite")), 9);
    for (let i = 0; i < taken; i++) job.settleJudge();
    expect(meter.reserved).toBe(0);
  });

  it("images that resolve late: no more start than the cap pays for, and what lands stays under it", async () => {
    const cap = 0.13;
    const { job, meter, requests } = setup({ MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: String(cap) }, { latency: { sprite: 40 } });
    const needs = entitySlots(odd).filter((n) => n.genPriority > 0).slice(0, 4);
    expect(needs.length).toBe(4);
    const go = needs.filter(() => job.takeImage());
    expect(go.length).toBe(2);
    const made = job.generateNow(odd, go);
    // While both are in flight nothing is spent yet, and no third image may start.
    await Promise.resolve();
    expect(meter.usd).toBe(0);
    expect(job.planView().canGenerate).toBe(false);
    await made;
    expect(requests.filter((r) => r.label.startsWith("sprite:"))).toHaveLength(2);
    expect(meter.reserved).toBe(0);
    expect(meter.usd).toBeCloseTo(2 * FAKE_IMAGE_USD, 6);
    expect(meter.usd).toBeLessThanOrEqual(cap);
    // Spent plus one more estimate passes the cap: still no room.
    expect(job.takeImage()).toBe(false);
  });

  it("the early pass and the plan's poses together stay within the cap", async () => {
    const cap = 0.25;
    const { job, meter, run } = setup({ MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: String(cap), PIPELINE_STATE_IMAGES: "1" }, { latency: { sprite: 30, state: 30 } });
    job.startEarly(odd);
    const ready = startStateImages(run, job, odd);
    const fin = await job.finish(odd);
    const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
    await actOnPlan(run, job, bundle, ready);
    expect(meter.reserved).toBe(0);
    expect(meter.usd).toBeLessThanOrEqual(cap);
    // Sprites hold $0.048 and state edits $0.063 (c1): as many images start as the holds of their kinds pay for.
    const n = meter.calls.filter((c) => c.kind === "image").length;
    expect(n).toBeGreaterThanOrEqual(Math.floor(cap / imageHold("edit")));
    expect(n).toBeLessThanOrEqual(Math.floor(cap / imageHold("sprite")));
  });
});

describe("what a failed image cost (f6)", () => {
  it("a sprite that was generated and then failed in our processing is booked at its cost, and not reported made", async () => {
    const { job, meter, logs } = setup({}, { answer: async () => new Uint8Array([1, 2, 3, 4]) });
    const need = entitySlots(odd).find((n) => n.key === "player")!;
    expect(job.takeImage()).toBe(true);
    const made = await job.generateNow(odd, [need]);
    expect(made.size).toBe(0);
    expect(logs.join("\n")).toMatch(/\[sprite player\] failed/);
    const rec = meter.calls.find((c) => c.label === "sprite:player")!;
    expect(rec.usd).toBeCloseTo(FAKE_IMAGE_USD, 6);
    expect(meter.reserved).toBe(0);
  });
});

describe("the edit call's input type (f7)", () => {
  it("is read from the stored sprite's bytes, not assumed", async () => {
    const png = fakePng(16, 16);
    expect(imageType(png)).toBe("image/png");
    const { run, requests } = setup({});
    const e = { need: { state: "player.hurt", subject: "player" }, slot: "player", asset: { id: "gen:player" }, frame: "hurt" } as unknown as EarnedImage;
    let settled = 0;
    await editImage(run, odd, e, png, () => settled++);
    expect(requests[0]!.images![0]!.mediaType).toBe("image/png");
    expect(settled).toBe(1);
    // A file that is no image is not sent at all (and its hold is released).
    expect(await editImage(run, odd, e, new Uint8Array([0, 1, 2, 3]), () => settled++)).toBeUndefined();
    expect(requests).toHaveLength(1);
    expect(settled).toBe(2);
  });
});

describe("a state image that fails its checks (f7)", () => {
  it("is not written: the stand-in stays and the report says why", async () => {
    const opaque = blank(128, 128);
    opaque.data.fill(200);
    const backdrop = await encodePng(opaque);
    const { job, run } = setup({ PIPELINE_STATE_IMAGES: "1", MAX_IMAGES_PER_GAME: "10", MAX_USD_PER_GAME: "5" }, {
      answer: (req) => (req.label.startsWith("state:") ? Promise.resolve(backdrop) : undefined),
    });
    job.startEarly(odd);
    const ready = startStateImages(run, job, odd);
    const fin = await job.finish(odd);
    const bundle: GameBundle = { spec: fin.spec, assets: fin.resolved, balance: {} };
    const acts = await actOnPlan(run, job, bundle, ready);
    const hero = acts.stateImages.find((s) => s.state === "player.hurt")!;
    expect(hero).toMatchObject({ how: "rejected", slot: "player" });
    expect(hero.rejected).toMatch(/background is not transparent/);
    expect(acts.stateImages.some((s) => s.how === "made")).toBe(false);
    expect(bundle.assets.assets["gen:player"]!.frames.hurt).toBeUndefined();
    const report = planReport(run, job, bundle, acts, []);
    expect(report.visuals.items.find((i) => i.state === "player.hurt")?.how).toBe("derived");
    expect(report.visuals.stateImages?.find((s) => s.state === "player.hurt")?.rejected).toBe(hero.rejected);
  });
});
