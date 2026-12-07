/**
 * The visual check asks whether the hero is what its tags say (issue #7) and whether the
 * streets and rooms fit the game's setting (issue #27).
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameBundle } from "@gen/spec";
import { CostMeter } from "../providers/cost";
import type { VisionRequest } from "../providers/types";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { Deadline } from "../util/clock";
import type { Run } from "./context";
import { visualCheck } from "./visual";

describe("visual check questions", () => {
  it("names the hero's look and the setting, and asks for a rematch when either is wrong", async () => {
    const spec = { ...FIXTURES.side_emberwake!, player: { ...FIXTURES.side_emberwake!.player, look: { tags: "small grey tabby cat in a yellow raincoat" } } };
    const clock = new VirtualClock();
    let seen: VisionRequest | undefined;
    const models = new FakeModels(spec, clock, new CostMeter(), { answers: { visual: (req) => { seen = req as VisionRequest; return undefined as never; } } });
    const host = fakeHost({ shots: [{ label: "start", dataUrl: "data:image/webp;base64,AAAA" }] }).host;
    const run = { host, models, clock, deadline: new Deadline(clock, 170_000), timings: {} } as unknown as Run;
    const bundle = { spec, assets: { base: "", slots: {}, assets: {} } } as unknown as GameBundle;
    await visualCheck(run, bundle);
    expect(seen?.user).toMatch(/The hero \(slot key player\) should look like: small grey tabby cat in a yellow raincoat\./);
    expect(seen?.user).toMatch(/suggest rematch for player/);
    expect(seen?.user).toMatch(new RegExp(`Setting: ${spec.meta.tagline.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  });
});
