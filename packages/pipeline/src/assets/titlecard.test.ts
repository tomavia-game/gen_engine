/**
 * The title card draws the hero from its look tags; a library sprite is its reference only when it is the right
 * kind and names what the hero is (issue #63). The three heroes are the study's (2026-12-14): Pearls in the Snow
 * (hotel-heron), The Drowned Archive (drowned-archive) and Straw Sentinel (pumpkin-watch), whose cards drew the
 * hero as the aviator girl, the courier in the red jacket and a farm girl.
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
import { cardHeroMismatch, lookHead } from "./cardhero";
import { spriteQueue } from "./spend";
import { entitySlots } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;
/** The library the study's games were built on: before the feedback round drew a scarecrow hero and a librarian. */
const studyLibrary: AssetManifest = { ...manifest, assets: manifest.assets.filter((a) => !a.source.batch.startsWith("fb_")) };

function job(spec: GameSpec, lib: AssetManifest = manifest) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const prompts = new Map<string, string>();
  const image = models.image.bind(models);
  models.image = async (req) => (prompts.set(req.label, req.prompt), image(req));
  const { host } = fakeHost({ manifest: lib });
  const images = models.images;
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  return { assets: new AssetJob(run), prompts, images };
}

const brief = (lookTags: string) => ({ player: { lookTags }, fantasy: "", twist: "", tone: "heroic", regions: [], titleCard: "A hero on a hill." }) as unknown as BriefOut;
const withHero = (tags: string): GameSpec => ({ ...side, player: { ...side.player, look: { tags } } });

/** The study's heroes: their look tags and the library sprite their card copied. */
const STUDY = [
  { game: "hotel-heron", tags: "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand, snow on shoulders", copied: "chr_sky_pilot" },
  { game: "drowned-archive", tags: "young woman librarian, blue cardigan, ink-stained apron, brass lantern, quill-shaped short sword", copied: "chr_m_courier" },
  { game: "pumpkin-watch", tags: "straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes", copied: "chr_farm_girl" },
];

describe("the title card copies no wrong hero sprite (#63)", () => {
  it.each(STUDY)("$game: the card prompt does not take $copied as its hero", async ({ tags, copied }) => {
    const spec = withHero(tags);
    const { assets, prompts } = job(spec, studyLibrary);
    assets.startTitleCard(brief(tags));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    const card = prompts.get("titlecard")!;
    expect(card).toContain(`The hero: ${tags}.`);
    expect(card).toContain("no symbols or pictures paired or listed as if they were a lesson");
    expect(card).not.toContain(heroLine(byId.get(copied)!));
    expect(card).not.toContain("Draw the hero as this character");
    // The game's hero is not forced onto the copied sprite by the title card.
    const fits = assets.planView().fits;
    if (resolved.slots.player!.asset === copied) expect(fits.get("player")).not.toBe("good");
  });

  it("a scarecrow hero gets its own sprite, drawn from the same tags as the card", async () => {
    const { tags } = STUDY[2]!;
    const spec = withHero(tags);
    const { assets, prompts } = job(spec, studyLibrary);
    assets.startTitleCard(brief(tags));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    expect(resolved.slots.player!.asset).toBe("gen:player");
    expect(prompts.get("sprite:player")).toContain(tags);
  });

  it("a fitting library hero is still the card's reference (the prompt is unchanged when the pick is fine)", async () => {
    const tags = "small grey tabby cat, yellow raincoat, tiny glowing brass lantern on collar";
    const spec = withHero(tags);
    const { assets, prompts } = job(spec);
    assets.startTitleCard(brief(tags));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    expect(prompts.get("titlecard")).toContain(`Draw the hero as this character: ${heroLine(byId.get(resolved.slots.player!.asset)!)}`);
  });

  it("the title card never pins a wrong-kind hero, nor turns a poor pick into ok", () => {
    const { assets } = job(withHero(STUDY[2]!.tags));
    const a = assets as unknown as { titleHero?: unknown; picks: Map<string, { slot: { asset: string }; fit: string; candidates: unknown[] }>; pinTitleHero(n: unknown[]): string };
    const need = { key: "player", kind: "character", text: STUDY[2]!.tags, prefer: ["hero"], world: false, genPriority: 100 };
    // Wrong kind: the farm girl for a scarecrow.
    a.titleHero = byId.get("chr_farm_girl");
    a.picks.set("player", { slot: { asset: "chr_scarecrow_x" }, fit: "poor", candidates: [] });
    expect(a.pinTitleHero([need])).toBe("");
    expect(a.picks.get("player")!.slot.asset).toBe("chr_scarecrow_x");
    // Already the pick but judged poor: it stays poor (a custom sprite may still be made).
    a.picks.set("player", { slot: { asset: "chr_farm_girl" }, fit: "poor", candidates: [] });
    expect(a.pinTitleHero([need])).toBe("");
    expect(a.picks.get("player")!.fit).toBe("poor");
  });

  it("reads what the hero is from the head of its look tags", () => {
    expect(lookHead(STUDY[0]!.tags)).toBe("inspector");
    expect(lookHead("brave young knight in silver armour")).toBe("knight");
    expect(lookHead("small grey tabby cat, yellow raincoat")).toBe("cat");
    expect(cardHeroMismatch(STUDY[0]!.tags, byId.get("chr_sky_pilot")!)).toMatch(/inspector/);
    expect(cardHeroMismatch(STUDY[2]!.tags, byId.get("chr_farm_girl")!)).toBeTruthy();
    expect(cardHeroMismatch("brave young knight in silver armour", byId.get("chr_knight_pim")!)).toBeUndefined();
  });
});

/** The card's hero and the game's hero are one character: a sprite the card refuses is a poor hero fit (#63, second half). */
describe("the game's hero follows the card when the card refuses the library sprite (#63)", () => {
  const heroRun = async (tags: string, lib: AssetManifest) => {
    const spec = withHero(tags);
    const { assets, prompts, images } = job(spec, lib);
    assets.startTitleCard(brief(tags));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    return { hero: resolved.slots.player!.asset, prompts, images };
  };

  it.each(STUDY)("$game, on the library the study used: the hero is generated from the card's look tags", async ({ tags }) => {
    const { hero, prompts, images } = await heroRun(tags, studyLibrary);
    expect(prompts.get("titlecard")).not.toContain("Draw the hero as this character");
    expect(images).toContain("sprite:player");
    expect(hero).toBe("gen:player");
    expect(prompts.get("sprite:player")).toContain(tags);
  });

  it.each(STUDY)("$game, on today's library: a library hero only when the card takes it too, and then no image is spent", async ({ tags }) => {
    const { hero, prompts, images } = await heroRun(tags, manifest);
    if (hero === "gen:player") {
      expect(images).toContain("sprite:player");
      expect(prompts.get("titlecard")).not.toContain("Draw the hero as this character");
    } else {
      expect(cardHeroMismatch(tags, byId.get(hero)!)).toBeUndefined();
      expect(images).not.toContain("sprite:player");
    }
  });

  it("a hero the card takes as its reference is not generated", async () => {
    const tags = "small grey tabby cat, yellow raincoat, tiny glowing brass lantern on collar";
    const { hero, images, prompts } = await heroRun(tags, manifest);
    expect(hero).not.toBe("gen:player");
    expect(images).not.toContain("sprite:player");
    expect(prompts.get("titlecard")).toContain("Draw the hero as this character");
  });

  it("the sprite queue counts the card's refusal as a poor hero fit, and nothing more", () => {
    const queue = (tags: string, asset: string) => {
      const spec = withHero(tags);
      return spriteQueue(spec, entitySlots(spec).filter((n) => n.key === "player"), () => ({ asset, fit: "ok" }), manifest).map((n) => n.key);
    };
    expect(queue(STUDY[1]!.tags, "chr_m_courier")).toEqual(["player"]);
    expect(queue("brave young knight in silver armour", "chr_knight_pim")).toEqual([]);
  });
});
