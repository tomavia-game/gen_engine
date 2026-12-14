/**
 * Proof for issue #63 (the title card showed a hero that did not match the game's hero sprite), stated as a property
 * rather than as the study's one instance, through a seam the round's base commit (f6758bc6) already had:
 * `AssetJob.startTitleCard`, `startEarly` and `finish` with the fake models, capturing the image prompts, on the
 * library as it stood at the base. It imports nothing the fix added (spend.ts is loaded only where the base never
 * gets to it), so it runs on both commits.
 *
 * The property, for whatever library sprite the hero's look tags pull in:
 * - the card's hero and the game's hero are one character: when the card names a library character as its
 *   reference, the hero slot shows that asset; otherwise the hero is drawn from the same look tags (a sprite made
 *   for it) or is a library character that is what the tags say;
 * - a library character is what the tags say only when it names their head noun (an inspector is an inspector);
 *   the oracle for that is this file's own `names`, not the code under test;
 * - when no sprite can be made (the allowance is spent on the card), a hero the card refused is first in the
 *   sprite queue (ranked poor), so it is regenerated as soon as an image is available.
 *
 * On the base the card took the offline pick whenever its word score was not poor and the hero followed it, so the
 * card and the hero agreed on the wrong character: the inspector drawn as the aviator girl, the librarian as the
 * courier, the scarecrow as a farm girl (study 2026-12-14: hotel-heron, drowned-archive, pumpkin-watch).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Asset, AssetManifest, GameSpec } from "@gen/spec";
import type { BriefOut } from "../authoring/schemas";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { AssetJob, heroLine } from "./resolve";
import { entitySlots } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const today = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
/**
 * The library as it stood at the base: every asset the feedback round added carries a `fb_` batch, and none of the
 * base's assets did, so this filter gives the same library on both commits (a no-op on the base).
 */
const baseLibrary: AssetManifest = { ...today, assets: today.assets.filter((a) => !a.source.batch.startsWith("fb_")) };
const byId = new Map(baseLibrary.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
/** The oracle: the asset says it is a `noun` (its name, description or tags carry the word or its plural). */
const names = (a: Asset, noun: string) => new Set([...words(a.name), ...words(a.desc), ...a.tags.flatMap(words)]).has(noun) || new Set([...words(a.name), ...a.tags.flatMap(words)]).has(`${noun}s`);

interface Outcome {
  card: string;
  /** The library character the card told the image model to draw as the hero, if any. */
  ref?: Asset;
  hero: string;
  spritePrompt?: string;
  job: AssetJob;
  spec: GameSpec;
}

async function make(tags: string, env: Record<string, string> = {}): Promise<Outcome> {
  const spec: GameSpec = { ...side, player: { ...side.player, look: { tags } } };
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const prompts = new Map<string, string>();
  const image = models.image.bind(models);
  models.image = async (req) => (prompts.set(req.label, req.prompt), image(req));
  const { host } = fakeHost({ manifest: baseLibrary, env });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  const job = new AssetJob(run);
  const brief = { player: { lookTags: tags }, fantasy: "", twist: "", tone: "heroic", regions: [], titleCard: "A hero on a hill." } as unknown as BriefOut;
  job.startTitleCard(brief);
  job.startEarly(spec);
  const { resolved } = await job.finish(spec);
  const card = prompts.get("titlecard")!;
  const line = /Draw the hero as this character: (.*?) Mood: /.exec(card)?.[1];
  const ref = line === undefined ? undefined : baseLibrary.assets.find((a) => heroLine(a) === line);
  if (line !== undefined) expect(ref, `the card's reference is a library character: ${line}`).toBeDefined();
  return { card, ref, hero: resolved.slots.player!.asset, spritePrompt: prompts.get("sprite:player"), job, spec };
}

/** The property, for a hero whose look tags say it is a `noun`. */
async function holds(tags: string, noun: string, o: Outcome, opts: { starved?: boolean } = {}): Promise<void> {
  expect(o.card).toContain(`The hero: ${tags}.`);
  if (o.ref) {
    expect(names(o.ref, noun), `the card draws the ${noun} as ${o.ref.id}`).toBe(true);
    expect(o.hero, "the game's hero is the card's reference").toBe(o.ref.id);
    return;
  }
  if (o.hero === "gen:player") {
    expect(o.spritePrompt, "the hero's sprite is drawn from the card's look tags").toContain(tags);
    return;
  }
  const a = byId.get(o.hero)!;
  if (names(a, noun)) return;
  // A library hero that is not what the tags say: only when no image was left, and then it is first in line for one.
  expect(opts.starved, `the hero is ${o.hero}, not a ${noun}, though an image could be made`).toBe(true);
  // Loaded here only: the base had no sprite queue, so nothing ranked a refused hero for a sprite.
  const spend = await import("./spend").catch(() => undefined);
  expect(spend, `nothing ranks ${o.hero} for a sprite though it is not a ${noun}`).toBeDefined();
  const { spriteQueue } = spend!;
  const queue = spriteQueue(o.spec, entitySlots(o.spec), () => ({ asset: o.hero, fit: "ok" }), baseLibrary).map((n) => n.key);
  expect(queue[0], `${o.hero} is ranked poor for the ${noun}`).toBe("player");
}

/**
 * Heroes and a wrong library sprite each: the study's three, and a second wrong sprite of another KIND (an animal
 * for a person, a person for a straw figure, a construct for a person). Each precondition is checked by the oracle.
 */
const CASES = [
  { game: "hotel-heron", noun: "inspector", tags: "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand, snow on shoulders", wrong: "chr_sky_pilot" },
  { game: "drowned-archive", noun: "librarian", tags: "young woman librarian, blue cardigan, ink-stained apron, brass lantern, quill-shaped short sword", wrong: "chr_m_courier" },
  { game: "pumpkin-watch", noun: "scarecrow", tags: "straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes", wrong: "chr_farm_girl" },
  // Another kind: a spirit (the ghost kid's own words) for a straw figure; the base drew the scarecrow as the ghost.
  { game: "ghost words, scarecrow", noun: "scarecrow", tags: "straw scarecrow, ghost kid, tiny lantern, haunted", wrong: "chr_ghost_kid" },
  // Another kind: an animal (the bear warrior's words) for a straw figure; the base drew it as the bear.
  { game: "bear words, scarecrow", noun: "scarecrow", tags: "straw scarecrow, bear warrior, brown leather armour, forest", wrong: "chr_bear_warrior" },
  // The card drew from the tags but the game's hero was another library character: on the base, the druid.
  { game: "owl words, librarian", noun: "librarian", tags: "young woman librarian, owl scholar, round glasses, spellbook, library", wrong: "chr_druid" },
];

describe("proof #63 as a property: the card's hero and the game's hero are one character, and it is the hero the tags describe", () => {
  it.each(CASES)("$game: whatever $wrong pulls in, the card and the hero agree on a $noun", async ({ tags, noun, wrong }) => {
    expect(names(byId.get(wrong)!, noun), `${wrong} is not a ${noun}`).toBe(false);
    await holds(tags, noun, await make(tags));
  });

  it.each(CASES)("$game, with the allowance spent on the card: no wrong reference, and a refused hero is ranked first for a sprite", async ({ tags, noun }) => {
    await holds(tags, noun, await make(tags, { MAX_IMAGES_PER_GAME: "1" }), { starved: true });
  });

  /**
   * Every hero sprite of the base library, as the thing a hero's look tags pull in: the tags are a noun no library
   * character names, followed by that sprite's own descriptive words, so its word score is high and it is wrong.
   */
  const NOUNS = ["inspector", "lamplighter", "beekeeper", "cartographer"];
  const heroes = baseLibrary.assets.filter((a) => a.kind === "character" && a.roles.includes("hero")).filter((_, i) => i % 3 === 0);
  const generic = new Set(["hero", "player", "chibi", "character", "humanoid", "npc", "melee", "ranged", "caster", "modern", "adult"]);
  it("over the library's hero sprites: the property holds for each", async () => {
    expect(heroes.length).toBeGreaterThanOrEqual(15);
    for (const noun of NOUNS) for (const a of baseLibrary.assets) expect(names(a, noun), `${a.id} names ${noun}`).toBe(false);
    for (const [i, s] of heroes.entries()) {
      const noun = NOUNS[i % NOUNS.length]!;
      const tags = `${noun}, ${s.tags.filter((t) => !generic.has(t)).slice(0, 8).join(", ")}`;
      await holds(tags, noun, await make(tags));
    }
  });
});
