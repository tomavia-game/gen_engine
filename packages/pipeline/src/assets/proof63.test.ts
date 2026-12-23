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
const baseLibrary: AssetManifest = { ...today, assets: today.assets.filter((a) => !a.source.batch.startsWith("fb_")) };
const byId = new Map(baseLibrary.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const names = (a: Asset, noun: string) => new Set([...words(a.name), ...words(a.desc), ...a.tags.flatMap(words)]).has(noun) || new Set([...words(a.name), ...a.tags.flatMap(words)]).has(`${noun}s`);

interface Outcome {
  card: string;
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
  expect(opts.starved, `the hero is ${o.hero}, not a ${noun}, though an image could be made`).toBe(true);
  const spend = await import("./spend").catch(() => undefined);
  expect(spend, `nothing ranks ${o.hero} for a sprite though it is not a ${noun}`).toBeDefined();
  const { spriteQueue } = spend!;
  const queue = spriteQueue(o.spec, entitySlots(o.spec), () => ({ asset: o.hero, fit: "ok" }), baseLibrary).map((n) => n.key);
  expect(queue[0], `${o.hero} is ranked poor for the ${noun}`).toBe("player");
}

const CASES = [
  { game: "hotel-heron", noun: "inspector", tags: "slim human inspector, long grey wool coat, red scarf, flat cap, notebook in hand, snow on shoulders", wrong: "chr_sky_pilot" },
  { game: "drowned-archive", noun: "librarian", tags: "young woman librarian, blue cardigan, ink-stained apron, brass lantern, quill-shaped short sword", wrong: "chr_m_courier" },
  { game: "pumpkin-watch", noun: "scarecrow", tags: "straw scarecrow, burlap sack head with stitched grin, patched brown coat, tattered straw hat, glowing orange eyes", wrong: "chr_farm_girl" },
  { game: "ghost words, scarecrow", noun: "scarecrow", tags: "straw scarecrow, ghost kid, tiny lantern, haunted", wrong: "chr_ghost_kid" },
  { game: "bear words, scarecrow", noun: "scarecrow", tags: "straw scarecrow, bear warrior, brown leather armour, forest", wrong: "chr_bear_warrior" },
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
