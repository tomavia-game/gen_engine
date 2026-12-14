/**
 * Proven art and reused sprites from a reference pack (assets/reference.ts), against a small
 * hand-made manifest and, for "no pack changes nothing", the real library and the asset stage.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIXTURES } from "@gen/spec/fixtures";
import type { Asset, AssetManifest, GameSpec, ReferencePack } from "@gen/spec";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { samplePack, spriteAsset } from "../reference/fixture";
import type { SlotNeed } from "./slots";
import { ART_LOOK_MIN, ReferenceUse, lookOverlap, type PickLike } from "./reference";
import { AssetJob } from "./resolve";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const library = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const side = FIXTURES.side_emberwake!;

const lib = (id: string, kind: Asset["kind"], tags: string[], roles: string[] = []): Asset => ({ ...spriteAsset(id, kind, tags, roles, `${id}.png`), source: { model: "library", sheet: "", batch: "" } });
const manifest: AssetManifest = {
  version: 1, style: "", generatedAt: "",
  assets: [
    lib("lib_golem", "enemy", ["moss", "golem", "hulking"], ["brute"]),
    lib("lib_rat", "enemy", ["rat", "grey"], ["swarm"]),
    lib("lib_old_man", "character", ["old", "man", "bearded", "baker"], ["npc"]),
    lib("lib_old_woman", "character", ["old", "woman", "baker", "apron"], ["npc"]),
    lib("lib_ground", "texture", ["forest", "ground"], ["ground"]),
    lib("lib_ground_b", "texture", ["forest", "ground", "roots"], ["ground"]),
  ],
};

/** A spec with just what slot vocabulary lookups read. */
const spec = { enemies: [{ id: "moss", archetype: "brute" }, { id: "rat", archetype: "swarm" }], bosses: [], weapons: [], objects: [], npcs: [] } as unknown as GameSpec;
const enemyNeed: SlotNeed = { key: "enemy:moss", kind: "enemy", text: "hulking moss golem with glowing eyes", prefer: ["brute"], world: false, genPriority: 60, group: "enemy" };
const cand = (id: string, score = 5) => ({ asset: manifest.assets.find((a) => a.id === id)!, text: score, score });
const picksWith = (key: string, asset: string, fit: PickLike["fit"]) => new Map<string, PickLike>([[key, { slot: { asset }, fit, candidates: [cand(asset)] }]]);

function prefer(pack: ReferencePack, needs: SlotNeed[], picks: Map<string, PickLike>) {
  const use = new ReferenceUse();
  use.preferArt(pack, spec, needs, picks, manifest);
  return use;
}

describe("proven art choices", () => {
  it("look overlap counts shared look words", () => {
    const m = lookOverlap(enemyNeed.text, "Zorblat hulking moss golem");
    expect(m.shared).toBe(3);
    expect(m.score).toBeGreaterThanOrEqual(ART_LOOK_MIN);
    expect(lookOverlap("red fox", "blue whale").score).toBe(0);
  });

  it("becomes the pick, with its proven hue, when the offline pick is poor", () => {
    const picks = picksWith(enemyNeed.key, "lib_rat", "poor");
    const use = prefer(samplePack(), [enemyNeed], picks);
    const p = picks.get(enemyNeed.key)!;
    expect(p.slot).toEqual({ asset: "lib_golem", alts: ["lib_rat"], hue: 30 });
    expect(p.fit).toBe("ok");
    expect(p.candidates[0]!.asset.id).toBe("lib_golem");
    expect(use.counts({ base: "", slots: { [enemyNeed.key]: p.slot }, assets: {} })).toEqual({ art: 1, sprites: 0, world: 0, games: ["g1"] });
  });

  it("becomes the pick when there was none", () => {
    const picks = new Map<string, PickLike>();
    prefer(samplePack(), [enemyNeed], picks);
    expect(picks.get(enemyNeed.key)!.slot.asset).toBe("lib_golem");
  });

  it("goes first in the shortlist without overriding a good offline pick or its hue", () => {
    const picks = picksWith(enemyNeed.key, "lib_rat", "ok");
    prefer(samplePack(), [enemyNeed], picks);
    const p = picks.get(enemyNeed.key)!;
    expect(p.slot).toEqual({ asset: "lib_rat" });
    expect(p.candidates.map((c) => c.asset.id)).toEqual(["lib_golem", "lib_rat"]);
  });

  it("is ignored when the look does not match", () => {
    const picks = picksWith(enemyNeed.key, "lib_rat", "poor");
    prefer(samplePack({ art: [{ ...samplePack().art[0]!, look: "Zorblat crystal spider" }] }), [enemyNeed], picks);
    expect(picks.get(enemyNeed.key)!.slot).toEqual({ asset: "lib_rat" });
    expect(picks.get(enemyNeed.key)!.candidates.map((c) => c.asset.id)).toEqual(["lib_rat"]);
  });

  it("is ignored when the asset is not in the manifest", () => {
    const picks = picksWith(enemyNeed.key, "lib_rat", "poor");
    prefer(samplePack({ art: [{ ...samplePack().art[0]!, asset: "gone_golem" }] }), [enemyNeed], picks);
    expect(picks.get(enemyNeed.key)!.slot.asset).toBe("lib_rat");
  });

  it("is ignored when the role or the archetype differs", () => {
    for (const art of [{ ...samplePack().art[0]!, role: "boss" as const }, { ...samplePack().art[0]!, vocab: "flyer" }]) {
      const picks = picksWith(enemyNeed.key, "lib_rat", "poor");
      prefer(samplePack({ art: [art] }), [enemyNeed], picks);
      expect(picks.get(enemyNeed.key)!.slot.asset).toBe("lib_rat");
    }
  });

  it("is ignored when it breaks the character's figure", () => {
    const need: SlotNeed = { key: "npc:tilda", kind: "character", text: "old woman baker with a flour apron", prefer: ["npc"], world: false, genPriority: 0, group: "npc" };
    const picks = picksWith(need.key, "lib_old_woman", "poor");
    prefer(samplePack({ art: [{ role: "npc", look: "old baker apron flour", asset: "lib_old_man", from: "g1", score: 0.8 }] }), [need], picks);
    expect(picks.get(need.key)!.slot.asset).toBe("lib_old_woman");
  });

  it("is ignored when another named character already has the asset, and portraits follow a new pick", () => {
    const a: SlotNeed = { key: "npc:tilda", kind: "character", text: "old woman baker with a flour apron", prefer: ["npc"], world: false, genPriority: 0, group: "npc" };
    const b: SlotNeed = { ...a, key: "npc:bea" };
    const portrait: SlotNeed = { key: "portrait:tilda", kind: "character", text: a.text, prefer: [], world: false, genPriority: 0, sameAs: a.key };
    const art = [{ role: "npc" as const, look: "old woman baker apron flour", asset: "lib_old_woman", from: "g1", score: 0.8 }];
    const held = new Map<string, PickLike>([[a.key, { slot: { asset: "lib_rat" }, fit: "poor", candidates: [] }], [b.key, { slot: { asset: "lib_old_woman" }, fit: "ok", candidates: [] }]]);
    prefer(samplePack({ art }), [a, b, portrait], held);
    expect(held.get(a.key)!.slot.asset).toBe("lib_rat");
    const free = new Map<string, PickLike>([[a.key, { slot: { asset: "lib_rat" }, fit: "poor", candidates: [] }]]);
    prefer(samplePack({ art }), [a, portrait], free);
    expect(free.get(a.key)!.slot.asset).toBe("lib_old_woman");
    expect(free.get(portrait.key)!.slot.asset).toBe("lib_old_woman");
  });

  it("changes nothing without a pack", () => {
    const picks = picksWith(enemyNeed.key, "lib_rat", "poor");
    const before = structuredClone([...picks]);
    for (const pack of [null, undefined]) new ReferenceUse().preferArt(pack, spec, [enemyNeed], picks, manifest);
    expect([...picks]).toEqual(before);
  });
});

describe("world slots", () => {
  it("a proven choice among the slot's suitable assets goes first; the old pick stays an alternate", () => {
    const need: SlotNeed = { key: "terrain:forest:ground", kind: "texture", text: "forest ground", biome: "forest", role: "ground", prefer: ["ground"], world: true, genPriority: 0 };
    const picks = new Map<string, PickLike>([[need.key, { slot: { asset: "lib_ground_b", alts: ["lib_ground"] }, fit: "ok", candidates: [cand("lib_ground_b"), cand("lib_ground")] }]]);
    const use = new ReferenceUse();
    use.preferWorld(samplePack(), [need], picks);
    expect(picks.get(need.key)!.slot).toEqual({ asset: "lib_ground", alts: ["lib_ground_b"] });
    expect(use.counts({ base: "", slots: { [need.key]: picks.get(need.key)!.slot }, assets: {} }).world).toBe(1);
    // Not one of the slot's candidates: left alone.
    const other = new Map<string, PickLike>([[need.key, { slot: { asset: "lib_ground_b" }, fit: "ok", candidates: [cand("lib_ground_b")] }]]);
    new ReferenceUse().preferWorld(samplePack(), [need], other);
    expect(other.get(need.key)!.slot).toEqual({ asset: "lib_ground_b" });
  });
});

/** The asset stage of one game with fake models that count image calls. */
function job(game: GameSpec, references: ReferencePack | null | undefined, opts: { manifest?: AssetManifest; maxImages?: number } = {}) {
  const clock = new VirtualClock();
  const meter = new CostMeter();
  const models = new FakeModels(game, clock, meter);
  const { host } = fakeHost({ manifest: opts.manifest ?? library, env: { MAX_IMAGES_PER_GAME: String(opts.maxImages ?? 4) } });
  const run = {
    host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7,
    axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {},
    ...(references !== undefined ? { references } : {}),
  } as unknown as Run;
  return { assets: new AssetJob(run), models };
}

async function resolve(game: GameSpec, references: ReferencePack | null | undefined, opts: { manifest?: AssetManifest; maxImages?: number } = {}) {
  const { assets, models } = job(game, references, opts);
  assets.startEarly(game);
  const out = await assets.finish(game);
  return { ...out, images: models.images, imagesUsed: assets.imagesUsed, counts: assets.reference.counts(out.resolved) };
}

describe("sprite reuse", () => {
  const empty: AssetManifest = { version: 1, style: "", generatedAt: "", assets: [] };
  const hero = { ...side, player: { ...side.player, look: { tags: "brave fox knight with a red scarf" } } };

  it("fills the slot from the close game's sprite: no image call, the budget goes to the next slot", async () => {
    const plain = await resolve(hero, null, { manifest: empty, maxImages: 1 });
    expect(plain.images).toEqual(["sprite:player"]);
    const reused = await resolve(hero, samplePack(), { manifest: empty, maxImages: 1 });
    expect(reused.images).not.toContain("sprite:player");
    expect(reused.images).toHaveLength(1);
    const slot = reused.resolved.slots.player!;
    expect(slot).toEqual({ asset: "ref:g1:0", url: "https://cdn.example/games/g1/player.png" });
    expect(reused.resolved.slots["portrait:player"]).toEqual(slot);
    expect(reused.resolved.assets["ref:g1:0"]).toMatchObject({ id: "ref:g1:0", file: slot.url });
    expect(reused.spec.player.look.asset).toBe("ref:g1:0");
    expect(reused.counts).toMatchObject({ sprites: 1, games: ["g1"] });
  });

  it("is not used when the look only half matches (sprites need a closer match than library art)", async () => {
    const pack = samplePack({ sprites: [{ ...samplePack().sprites[0]!, look: "Zorblat fox wizard blue robe" }] });
    const r = await resolve(hero, pack, { manifest: empty, maxImages: 1 });
    expect(r.images).toEqual(["sprite:player"]);
    expect(r.counts.sprites).toBe(0);
  });
});

describe("no pack leaves the asset stage unchanged", () => {
  for (const name of ["side_emberwake", "top_lanternfox"] as const) {
    it(`${name}: absent, null and a pack with nothing that fits resolve the same`, async () => {
      const game = FIXTURES[name]!;
      const absent = await resolve(game, undefined);
      const none = await resolve(game, null);
      const unrelated = await resolve(game, samplePack({ art: [{ role: "item", look: "Zorblat purple umbrella", asset: "nope", from: "g1", score: 0.5 }], sprites: [], world: [] }));
      for (const r of [none, unrelated]) {
        expect(r.resolved).toEqual(absent.resolved);
        expect(r.spec).toEqual(absent.spec);
        expect(r.images).toEqual(absent.images);
      }
      expect(absent.counts).toEqual({ art: 0, sprites: 0, world: 0, games: [] });
    });
  }
});
