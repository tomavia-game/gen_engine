/**
 * Proof for issue #63 through a seam the round's base commit (f6758bc6) already had: `AssetJob.startTitleCard` with
 * the fake models, capturing the title card's image request, on the library as it stood at the base. It imports
 * nothing the fix added, so it runs on both commits and fails on the base, where the card told the image model to
 * draw the hero as whatever library sprite shared a few words with the look tags: the aviator girl for Pearls in the
 * Snow's inspector, the courier in the red jacket for The Drowned Archive's librarian and a farm girl for Straw
 * Sentinel's scarecrow (study 2026-12-14: hotel-heron, drowned-archive, pumpkin-watch).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import type { BriefOut } from "../authoring/schemas";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { AssetJob, heroLine } from "./resolve";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const today = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
/**
 * The library as it stood at the base: every asset the feedback round added carries a `fb_` batch, and none of the
 * base's assets did, so this filter gives the same library on both commits (a no-op on the base).
 */
const baseLibrary: AssetManifest = { ...today, assets: today.assets.filter((a) => !a.source.batch.startsWith("fb_")) };
const byId = new Map(baseLibrary.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;

/** The title card prompt the image model receives for a hero with these look tags. */
async function cardPrompt(tags: string): Promise<string> {
  const spec: GameSpec = { ...side, player: { ...side.player, look: { tags } } };
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const prompts = new Map<string, string>();
  const image = models.image.bind(models);
  models.image = async (req) => (prompts.set(req.label, req.prompt), image(req));
  const { host } = fakeHost({ manifest: baseLibrary });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  const brief = { player: { lookTags: tags }, fantasy: "", twist: "", tone: "heroic", regions: [], titleCard: "A hero on a hill." } as unknown as BriefOut;
  job.startTitleCard(brief);
  await job.titleCard;
  return prompts.get("titlecard")!;
}

/** The study's heroes: their look tags and the library sprite their card copied. */
const STUDY = [
  { game: "hotel-heron", tags: "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand, snow on shoulders", copied: "chr_sky_pilot" },
  { game: "drowned-archive", tags: "young woman librarian, blue cardigan, ink-stained apron, brass lantern, quill-shaped short sword", copied: "chr_m_courier" },
  { game: "pumpkin-watch", tags: "straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes", copied: "chr_farm_girl" },
];

describe("proof #63 on the base's seam: the title card does not dress the hero as a wrong library sprite", () => {
  it.each(STUDY)("$game: the card prompt does not tell the image model to draw the hero as $copied", async ({ tags, copied }) => {
    const sprite = byId.get(copied);
    expect(sprite, `${copied} is in the base library`).toBeDefined();
    const card = await cardPrompt(tags);
    expect(card).toContain(`The hero: ${tags}.`);
    expect(card).not.toContain(`Draw the hero as this character: ${heroLine(sprite!)}`);
  });
});
