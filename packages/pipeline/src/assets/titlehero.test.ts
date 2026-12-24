/**
 * The hero on the title card is the hero in the game (issue #7), end to end through the asset stage:
 * the title card prompt names a library character, and the final hero slot and portrait use that character.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type AssetManifest, type GameSpec } from "@gen/spec";
import type { BriefOut } from "../authoring/schemas";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { AssetJob, heroLine } from "./resolve";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const side = FIXTURES.side_emberwake!;

/** The asset stage of one game, with the title card prompt it sent. */
function job(spec: GameSpec) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(spec, clock, meter);
  const prompts = new Map<string, string>();
  const image = models.image.bind(models);
  models.image = async (req) => (prompts.set(req.label, req.prompt), image(req));
  const { host } = fakeHost({ manifest });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
  return { assets: new AssetJob(run), prompts };
}

const brief = (lookTags: string) => ({ player: { lookTags }, fantasy: "", twist: "", tone: "heroic", regions: [], titleCard: "A hero on a hill." }) as unknown as BriefOut;
const withLooks = (player: string, npcs: string[]): GameSpec => ({
  ...side,
  player: { ...side.player, look: { tags: player } },
  npcs: side.npcs.map((n, i) => (npcs[i] ? { ...n, look: { tags: npcs[i]! } } : n)),
});

describe("the title card and the game show one hero (#7)", () => {
  it("the title card describes the library character the hero slot and portrait use", async () => {
    const tags = "small grey tabby cat, yellow raincoat, tiny glowing brass lantern on collar";
    const spec = withLooks(tags, []);
    const { assets, prompts } = job(spec);
    assets.startTitleCard(brief(tags));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    const hero = resolved.slots.player!.asset;
    expect(byId.get(hero)!.tags).toContain("cat");
    expect(prompts.get("titlecard")).toContain(`Draw the hero as this character: ${heroLine(byId.get(hero)!)}`);
    expect(resolved.slots["portrait:player"]?.asset).toBe(hero);
  });

  it("a game of ancient Egypt gets a hero of that culture on the card and in the game (#298)", async () => {
    const spec = parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-23/bundles/pharaoh-tiles.json"), "utf8")).spec);
    const tags = spec.player.look.tags;
    const { assets, prompts } = job(spec);
    assets.startTitleCard({ ...brief(tags), title: spec.meta.title, tagline: spec.meta.tagline, regions: spec.regions.map((r) => ({ name: r.name, purpose: "" })) } as unknown as BriefOut);
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    const hero = byId.get(resolved.slots.player!.asset)!;
    expect(hero.roles).toContain("egyptian");
    expect(prompts.get("titlecard")).toContain(`Draw the hero as this character: ${heroLine(hero)}`);
  });

  it("when the hero's tags changed after the brief and a named character got the title card's hero, they swap", async () => {
    const drawn = "brave young knight in silver armour";
    const { assets, prompts } = job(withLooks(drawn, []));
    // The spec's hero now reads as another knight, and a named character reads as the one the title card drew.
    const spec = withLooks("knight in dark shadow armour", [drawn]);
    assets.startTitleCard(brief(drawn));
    assets.startEarly(spec);
    const { resolved } = await assets.finish(spec);
    const titleHero = [...byId.values()].find((a) => prompts.get("titlecard")!.includes(heroLine(a)))!;
    expect(titleHero).toBeDefined();
    expect(resolved.slots.player!.asset).toBe(titleHero.id);
    expect(resolved.slots["portrait:player"]?.asset).toBe(titleHero.id);
    const npc = `npc:${side.npcs[0]!.id}`;
    expect(resolved.slots[npc]!.asset).not.toBe(titleHero.id);
    expect(resolved.slots[`portrait:${side.npcs[0]!.id}`]?.asset).toBe(resolved.slots[npc]!.asset);
  });
});
