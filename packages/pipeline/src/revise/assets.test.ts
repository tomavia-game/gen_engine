/**
 * A revision keeps the art the game had (revise/assets.ts): every slot it resolved stays exactly
 * as it was unless the thing's look changed; only new and changed slots are picked, from the
 * library, with no generated images.
 */
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Asset, AssetManifest, GameBundle, GameSpec } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { resolveAssetsOffline } from "../assets/offline";
import { keptSlots, reviseAssets } from "./assets";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const side = FIXTURES.side_emberwake!;

/** A small library: a few of every kind the fixture asks for, tagged so search finds them. */
function library(): AssetManifest {
  const asset = (id: string, kind: Asset["kind"], tags: string[], roles: string[] = [], biomes: string[] = []): Asset => ({
    id, kind, name: id, tags, desc: tags.join(" "), biomes, file: `${kind}/${id}.png`, w: 64, h: 64,
    frames: { idle: [{ x: 0, y: 0, w: 64, h: 64, px: 32, py: 64 }] }, tiles: 1, facing: "right", hue: 30, hueShare: 0.5, colors: [], roles,
    source: { model: "test", sheet: "", batch: "" },
  });
  const assets: Asset[] = [];
  for (let i = 0; i < 4; i++) {
    assets.push(asset(`hero_${i}`, "character", ["hero", "fox", "knight", "ember"], ["hero", "npc", "merchant", "humanoid"]));
    assets.push(asset(`npc_${i}`, "character", ["villager", "old", "keeper"], ["npc", "merchant", "humanoid"]));
    assets.push(asset(`enemy_${i}`, "enemy", ["frost", "imp", "boar", "mite", "slime", "bat"], ["walker", "flyer", "flying", "brute", "swarm", "shooter", "charger", "jumper"]));
    assets.push(asset(`boss_${i}`, "boss", ["warden", "rime", "ice", "giant"], ["giant", "flying", "fan", "ring", "slam"]));
    assets.push(asset(`item_${i}`, "item", ["shard", "ember", "boots", "key", "heart", "coin"], ["key", "heal", "ability", "currency", "quest", "upgrade"]));
    assets.push(asset(`weapon_${i}`, "weapon", ["sword", "blade", "staff", "bow"], ["melee", "ranged", "magic"]));
    assets.push(asset(`proj_${i}`, "projectile", ["bolt", "fire", "ice", "orb"], ["fire", "ice", "none", "arcane"]));
  }
  return { version: 1, style: "test", generatedAt: "", assets };
}

function makeRun(manifest: AssetManifest | "broken", images: string[]): Run {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(side, clock, meter);
  const image = models.image.bind(models);
  models.image = async (req) => (images.push(req.label), image(req));
  const { host } = fakeHost(manifest === "broken" ? {} : { manifest });
  if (manifest === "broken") host.loadLibrary = async () => { throw new Error("library offline"); };
  return {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "", gameId: "g", seed: side.meta.seed,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
  } as unknown as Run;
}

/** The published game: the library's offline picks, plus a sprite made for this game and a title card. */
function published(manifest: AssetManifest): GameBundle {
  const assets = resolveAssetsOffline(side, manifest, "https://cdn.example/library");
  const own: Asset = { ...manifest.assets[0]!, id: "gen:player", file: "https://cdn.example/games/g/player.png" };
  const card: Asset = { ...manifest.assets[0]!, id: "gen:titlecard", kind: "titlecard", file: "https://cdn.example/games/g/titlecard.jpg" };
  assets.slots.player = { asset: own.id, url: own.file };
  assets.slots.titlecard = { asset: card.id, url: card.file };
  assets.slots[`enemy:${side.enemies[0]!.id}`] = { ...assets.slots[`enemy:${side.enemies[0]!.id}`]!, hue: 40, tint: "#aabbcc", scale: 1.3 };
  assets.assets[own.id] = own;
  assets.assets[card.id] = card;
  return { spec: { ...side, look: { ...side.look, titleCard: card.id } }, assets, balance: {} };
}

const edit = (f: (s: GameSpec) => void): GameSpec => {
  const s = clone(side);
  f(s);
  return s;
};

describe("reviseAssets: a revision keeps the game's art", () => {
  const manifest = library();
  const before = published(manifest);

  it("keeps every slot exactly, with its embedded entries, when nothing's look changed", async () => {
    const images: string[] = [];
    const art = await reviseAssets(makeRun(manifest, images), before, clone(side));
    expect(art.newSlots).toBe(0);
    expect(art.resolved.slots).toEqual(before.assets.slots);
    for (const s of Object.values(before.assets.slots)) for (const id of [s.asset, ...(s.alts ?? [])]) expect(art.resolved.assets[id]).toEqual(before.assets.assets[id]);
    expect(images).toEqual([]);
    // The spec's look refs say the kept art, and the title card is kept.
    expect(art.spec.player.look.asset).toBe("gen:player");
    expect(art.spec.enemies[0]!.look.hue).toBe(40);
    expect(art.spec.look.titleCard).toBe("gen:titlecard");
  });

  it("picks anew only for a thing whose look changed, and for new things", async () => {
    const boss = side.bosses[0]!;
    const spec = edit((s) => {
      s.bosses[0]!.look.tags = "a giant ice warden with a crown of icicles";
      s.enemies.push({ ...clone(s.enemies[1]!), id: "frost_bat", name: "Frost Bat", look: { tags: "small frost bat" } });
      s.regions[0]!.enemies.push({ enemy: "frost_bat", weight: 1 });
    });
    const { kept, fresh } = keptSlots(before, spec);
    expect(fresh.map((n) => n.key)).toEqual(expect.arrayContaining([`boss:${boss.id}`, "enemy:frost_bat"]));
    expect(kept[`boss:${boss.id}`]).toBeUndefined();
    const images: string[] = [];
    const art = await reviseAssets(makeRun(manifest, images), before, spec);
    expect(images).toEqual([]);
    expect(art.resolved.slots["enemy:frost_bat"]?.asset).toBeTruthy();
    expect(art.newSlots).toBeGreaterThanOrEqual(2);
    for (const [k, s] of Object.entries(before.assets.slots)) if (k !== `boss:${boss.id}` && !k.startsWith(`proj:${boss.id}`)) expect(art.resolved.slots[k], k).toEqual(s);
  });

  it("gives a region's world art a fresh pick when its palette changed", () => {
    const spec = edit((s) => void (s.regions[0]!.palette = `${s.regions[0]!.palette}_night`));
    const { fresh } = keptSlots(before, spec);
    const biome = side.regions[0]!.biome;
    expect(fresh.some((n) => n.world && n.biome === biome)).toBe(true);
    // World slots of other biomes that the game had keep their art.
    expect(fresh.filter((n) => n.world && n.biome !== biome && before.assets.slots[n.key])).toEqual([]);
  });

  it("keeps the old art and leaves new slots to placeholders when the library cannot be loaded", async () => {
    const spec = edit((s) => {
      s.enemies.push({ ...clone(s.enemies[1]!), id: "frost_bat", name: "Frost Bat", look: { tags: "small frost bat" } });
      s.regions[0]!.enemies.push({ enemy: "frost_bat", weight: 1 });
    });
    const images: string[] = [];
    const art = await reviseAssets(makeRun("broken", images), before, spec);
    expect(art.resolved.slots["enemy:frost_bat"]).toBeUndefined();
    for (const [k, s] of Object.entries(before.assets.slots)) expect(art.resolved.slots[k], k).toEqual(s);
    for (const s of Object.values(before.assets.slots)) expect(art.resolved.assets[s.asset]).toEqual(before.assets.assets[s.asset]);
    expect(art.newSlots).toBe(0);
    expect(images).toEqual([]);
  });
});
