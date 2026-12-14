import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { AssetJob, DEFAULT_MAX_IMAGES, IMAGE_CALLS_AT_ONCE } from "./resolve";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import type { Run } from "../stages/context";
import type { ImageRequest } from "../providers/types";

const side = FIXTURES.side_emberwake!;

/** A job on an empty library (every slot wants a picture), whose image calls each stay open until the next tick. */
async function job(env: Record<string, string>) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(side as GameSpec, clock, meter);
  const image = models.image.bind(models);
  let open = 0, most = 0;
  models.image = (async (req: ImageRequest) => {
    most = Math.max(most, ++open);
    await new Promise((r) => setTimeout(r, 5));
    try {
      return await image(req);
    } finally {
      open--;
    }
  }) as typeof models.image;
  const { host } = fakeHost({ env });
  delete (host.env as Record<string, string | undefined>).MAX_IMAGES_PER_GAME;
  Object.assign(host.env, env);
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const j = new AssetJob(run);
  j.startEarly(side);
  await j.finish(side);
  return { images: models.images, most: () => most };
}

describe("the image allowance and how many image calls are open at once", () => {
  it("with no MAX_IMAGES_PER_GAME set, a game gets the default of eight images, never more", async () => {
    expect(DEFAULT_MAX_IMAGES).toBe(8);
    const { images } = await job({ MAX_USD_PER_GAME: "4" });
    expect(images.length).toBeGreaterThan(IMAGE_CALLS_AT_ONCE);
    expect(images.length).toBeLessThanOrEqual(DEFAULT_MAX_IMAGES);
  });

  it("at most four image calls are open at a time, and every one of them is still made", async () => {
    const { images, most } = await job({ MAX_IMAGES_PER_GAME: "12", MAX_USD_PER_GAME: "4" });
    expect(images.length).toBeGreaterThan(IMAGE_CALLS_AT_ONCE);
    expect(most()).toBe(IMAGE_CALLS_AT_ONCE);
  });
});
