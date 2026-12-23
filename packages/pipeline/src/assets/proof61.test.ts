import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { AssetJob } from "./resolve";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const today = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const baseLibrary: AssetManifest = { ...today, assets: today.assets.filter((a) => !a.source.batch.startsWith("fb_")) };
const byId = new Map(baseLibrary.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;

type ModelPick = { slot: string; asset: string; fit: string; hue: number };

async function spend(spec: GameSpec, cap: number, modelPicks: ModelPick[] = []) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const json = models.json.bind(models);
  models.json = (async (req: { label: string }) => (req.label === "asset_match" ? { picks: modelPicks } : json(req as never))) as typeof models.json;
  const { host } = fakeHost({ manifest: baseLibrary, env: { MAX_IMAGES_PER_GAME: String(cap) } });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  job.startEarly(spec);
  const { resolved } = await job.finish(spec);
  return { images: models.images, resolved };
}

const SCARECROW = "straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes";
const KRALL = "broad man in white suit, red tie, slicked grey hair, gutting hook, machine gun";
const NEST = "messy twig nest on a wooden fence post, black feathers, glowing eggs";

describe("proof #61 on the base's seam: the image allowance goes to the hero and the final boss", () => {
  it("one image, a scarecrow hero the library draws as a person and a minor enemy with a poor match: the hero gets it", async () => {
    const minor = side.enemies[0]!;
    const spec: GameSpec = {
      ...side,
      player: { ...side.player, look: { tags: SCARECROW } },
      enemies: side.enemies.map((e) => (e.id === minor.id ? { ...e, look: { tags: NEST } } : e)),
    };
    expect(baseLibrary.assets.some((a) => a.kind === "character" && /scarecrow/.test(`${a.id} ${a.tags.join(" ")}`))).toBe(false);
    const { images, resolved } = await spend(spec, 1);
    expect(images, "the one image was spent on").toEqual(["sprite:player"]);
    expect(resolved.slots.player!.asset).toBe("gen:player");
  });

  it("an image left and a final boss the match model rated ok but that is the wrong kind of thing: the boss is generated", async () => {
    const boss = side.bosses[side.bosses.length - 1]!;
    const spec: GameSpec = { ...side, bosses: side.bosses.map((b) => (b.id === boss.id ? { ...b, look: { tags: KRALL } } : b)) };
    const key = `boss:${boss.id}`;
    expect(byId.get("bos_m_hollow_king")).toBeDefined();
    const { images, resolved } = await spend(spec, 2, [{ slot: key, asset: "bos_m_hollow_king", fit: "ok", hue: 0 }]);
    expect(images, "the images spent").toContain(`sprite:${key}`);
    expect(resolved.slots[key]!.asset).toBe(`gen:${key}`);
  });
});
