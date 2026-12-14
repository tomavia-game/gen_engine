/**
 * Issue #61: custom sprites go to the most central slots whose pick is poor OR the wrong kind of thing, and the
 * whole allowance is spent down that ranking (the hero, the final boss, other bosses, signature enemies).
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { libraryManifest } from "../testing/stateArt";
import { AssetJob } from "./resolve";
import { resolveNeeds } from "./offline";
import { entitySlots } from "./slots";

const side = FIXTURES.side_emberwake!;
const noScarecrow = { ...libraryManifest, assets: libraryManifest.assets.filter((a) => !/scarecrow/.test(`${a.name} ${a.tags.join(" ")}`)) };

async function sprites(spec: GameSpec, cap: number, modelPicks: { slot: string; asset: string; fit: string; hue: number }[] = []) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const json = models.json.bind(models);
  models.json = (async (req: { label: string }) => (req.label === "asset_match" ? { picks: modelPicks } : json(req as never))) as typeof models.json;
  const { host } = fakeHost({ manifest: noScarecrow, env: { MAX_IMAGES_PER_GAME: String(cap) } });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  job.startEarly(spec);
  const fin = await job.finish(spec);
  return { images: models.images, fin };
}

describe("custom sprites by how central and how wrong (#61)", () => {
  it("a straw scarecrow hero the library can only draw as a person is generated first", async () => {
    const spec: GameSpec = { ...side, player: { ...side.player, look: { tags: "straw scarecrow with a pumpkin head, patched blue overalls, farm hat" } } };
    // The offline pick is a person with a decent text score: not "poor" by score.
    const pick = resolveNeeds(noScarecrow, entitySlots(spec)).get("player")!;
    expect(pick.slot.asset).not.toMatch(/scarecrow/);
    const { images, fin } = await sprites(spec, 1);
    expect(images[0]).toBe("sprite:player");
    expect(fin.resolved.slots.player!.asset).toBe("gen:player");
  });

  it("an unused image goes to a final boss the match model rated a fit but that is the wrong kind of thing", async () => {
    const boss = side.bosses[side.bosses.length - 1]!;
    const spec: GameSpec = { ...side, bosses: side.bosses.map((b) => (b.id === boss.id ? { ...b, look: { tags: "broad man in a white suit, red tie, slicked grey hair" } } : b)) };
    const cands = resolveNeeds(noScarecrow, entitySlots(spec)).get(`boss:${boss.id}`)!.candidates;
    const golem = cands.find((c) => c.asset.roles.includes("construct") || c.asset.roles.includes("beast") || /golem|beast|dragon|monster/.test(c.asset.tags.join(" ")));
    expect(golem, cands.map((c) => c.asset.id).join(",")).toBeDefined();
    const { images, fin } = await sprites(spec, 6, [{ slot: `boss:${boss.id}`, asset: golem!.asset.id, fit: "ok", hue: 0 }]);
    // Two guards meet here. The matcher refuses a wrong-kind choice while the offline pick is the right kind (#56),
    // so the boss is then a person from the library and needs no image; when the golem does stand, it is replaced (#61).
    const got = fin.resolved.slots[`boss:${boss.id}`]!.asset;
    expect(got).not.toBe(golem!.asset.id);
    if (images.includes(`sprite:boss:${boss.id}`)) expect(got).toBe(`gen:boss:${boss.id}`);
    else expect(libraryManifest.assets.find((x) => x.id === got)!.roles).toContain("humanoid");
  });
});
