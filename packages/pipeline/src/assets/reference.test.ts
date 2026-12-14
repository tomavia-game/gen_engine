/**
 * Proven art and reused sprites from a reference pack (assets/reference.ts), against a small
 * hand-made manifest and, for "no pack changes nothing", the real library and the asset stage.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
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
import { ART_LOOK_MIN, ReferenceUse, SPRITE_COPY_MAX_BYTES, SPRITE_LOOK_MIN, SPRITE_SHARED_MIN, fetchSprite, lookOverlap, refId, type PickLike } from "./reference";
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

  it("is offered right behind a good offline pick, which keeps the slot, its hue and the head of the shortlist", () => {
    // The pick was matched to what this creator's game says the thing is, and the model that reviews the
    // shortlist tends to take its first entry: a proven asset of a similar game must not lead it then.
    const picks = picksWith(enemyNeed.key, "lib_rat", "ok");
    prefer(samplePack(), [enemyNeed], picks);
    const p = picks.get(enemyNeed.key)!;
    expect(p.slot).toEqual({ asset: "lib_rat" });
    expect(p.candidates.map((c) => c.asset.id)).toEqual(["lib_rat", "lib_golem"]);
  });

  it("goes behind the slot's own pick, wherever that sits in the shortlist (the matcher takes one further down to avoid a repeat)", () => {
    const picks = new Map<string, PickLike>([[enemyNeed.key, { slot: { asset: "lib_rat" }, fit: "ok", candidates: [cand("lib_old_man"), cand("lib_rat"), cand("lib_old_woman")] }]]);
    prefer(samplePack(), [enemyNeed], picks);
    const p = picks.get(enemyNeed.key)!;
    expect(p.slot).toEqual({ asset: "lib_rat" });
    expect(p.candidates.map((c) => c.asset.id)).toEqual(["lib_old_man", "lib_rat", "lib_golem", "lib_old_woman"]);
    // Already in the shortlist further down: moved up behind the pick, not listed twice.
    const again = new Map<string, PickLike>([[enemyNeed.key, { slot: { asset: "lib_rat" }, fit: "ok", candidates: [cand("lib_old_man"), cand("lib_rat"), cand("lib_old_woman"), cand("lib_golem")] }]]);
    prefer(samplePack(), [enemyNeed], again);
    expect(again.get(enemyNeed.key)!.candidates.map((c) => c.asset.id)).toEqual(["lib_old_man", "lib_rat", "lib_golem", "lib_old_woman"]);
  });

  it("leaves the shortlist alone when the good pick is the proven asset itself", () => {
    const picks = picksWith(enemyNeed.key, "lib_golem", "ok");
    prefer(samplePack(), [enemyNeed], picks);
    expect(picks.get(enemyNeed.key)!.candidates.map((c) => c.asset.id)).toEqual(["lib_golem"]);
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

  describe("never overrides a colour, element, size or material the creator asked for", () => {
    const golem = (look: string, hue = 30) => samplePack({ art: [{ ...samplePack().art[0]!, look, hue }] });
    const pickFor = (text: string, look: string) => {
      const need = { ...enemyNeed, text };
      const picks = picksWith(need.key, "lib_rat", "poor");
      prefer(golem(look), [need], picks);
      return picks.get(need.key)!;
    };

    it("a proven pick whose look names another colour, or none, is not used for a red need", () => {
      for (const look of ["Zorblat blue hulking moss golem", "Zorblat hulking moss golem"]) {
        const p = pickFor("red hulking moss golem", look);
        expect(p.slot, look).toEqual({ asset: "lib_rat" });
        expect(p.candidates.map((c) => c.asset.id), look).toEqual(["lib_rat"]);
      }
    });

    it("hue: carried when both looks name the same colour or neither does", () => {
      expect(pickFor("red hulking moss golem", "Zorblat crimson hulking moss golem").slot).toEqual({ asset: "lib_golem", alts: ["lib_rat"], hue: 30 });
      expect(pickFor("hulking moss golem with glowing eyes", "Zorblat hulking moss golem").slot).toEqual({ asset: "lib_golem", alts: ["lib_rat"], hue: 30 });
    });

    it("hue: dropped when only the source look names a colour, while the asset is still used", () => {
      const p = pickFor("hulking moss golem with glowing eyes", "Zorblat green hulking moss golem");
      expect(p.slot).toEqual({ asset: "lib_golem", alts: ["lib_rat"] });
      expect(p.candidates[0]!.asset.id).toBe("lib_golem");
    });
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

/** PNG bytes as a source game's CDN would serve them. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const served = (over: { type?: string | null; status?: number; bytes?: Uint8Array; length?: number } = {}) =>
  vi.fn(async (url: string | URL | Request) => {
    if (!String(url).startsWith("https://cdn.example/games/g1/")) throw new Error("offline");
    const headers = new Headers();
    if (over.type !== null) headers.set("content-type", over.type ?? "image/png");
    if (over.length) headers.set("content-length", String(over.length));
    return new Response((over.bytes ?? PNG) as BodyInit, { status: over.status ?? 200, headers });
  });

describe("sprite reuse", () => {
  const empty: AssetManifest = { version: 1, style: "", generatedAt: "", assets: [] };
  const hero = { ...side, player: { ...side.player, look: { tags: "brave fox knight with a red scarf" } } };
  afterEach(() => void vi.unstubAllGlobals());

  it("fills the slot with a copy of the close game's sprite: no image call, the budget goes to the next slot", async () => {
    const plain = await resolve(hero, null, { manifest: empty, maxImages: 1 });
    expect(plain.images).toEqual(["sprite:player"]);
    const fetch = served();
    vi.stubGlobal("fetch", fetch);
    const reused = await resolve(hero, samplePack(), { manifest: empty, maxImages: 1 });
    expect(fetch).toHaveBeenCalledWith("https://cdn.example/games/g1/player.png", expect.anything());
    expect(reused.images).not.toContain("sprite:player");
    expect(reused.images).toHaveLength(1);
    const slot = reused.resolved.slots.player!;
    // The bytes were stored under THIS game ("g"), never pointed at the source game's URL.
    // Its id comes from the copied bytes and never names the source game (the bundle is public).
    const id = `ref:${createHash("sha256").update(PNG).digest("hex").slice(0, 12)}`;
    expect(refId(PNG)).toBe(id);
    expect(slot).toEqual({ asset: id, url: "https://cdn.example/games/g/player.png" });
    expect(JSON.stringify(reused.resolved)).not.toContain("g1");
    expect(reused.resolved.slots["portrait:player"]).toEqual(slot);
    expect(reused.resolved.assets[id]).toMatchObject({ id, file: slot.url });
    expect(reused.spec.player.look.asset).toBe(id);
    expect(reused.counts).toMatchObject({ sprites: 1, games: ["g1"] });
  });

  it("is not reused when its bytes cannot be copied: the slot gets a new image instead", async () => {
    for (const fetch of [served({ status: 404 }), served({ type: "text/html" }), vi.fn(async () => Promise.reject(new Error("offline")))]) {
      vi.stubGlobal("fetch", fetch);
      const r = await resolve(hero, samplePack(), { manifest: empty, maxImages: 1 });
      expect(fetch).toHaveBeenCalled();
      expect(r.images).toEqual(["sprite:player"]);
      expect(r.resolved.slots.player!.asset).toBe("gen:player");
      expect(r.counts.sprites).toBe(0);
    }
  });

  describe("never overrides what the creator asked for", () => {
    const NEED = "red dragon, huge wings, fire breath, scaly";
    const BLUE = "blue dragon, huge wings, ice breath, scaly";
    const dragon = (look: string) => ({ ...side, player: { ...side.player, look: { tags: look } } });
    const dragonPack = (look: string) => samplePack({
      sprites: [{ ...samplePack().sprites[0]!, look, asset: spriteAsset("ref:g1:0", "character", ["dragon", "wings", "scaly"]) }],
    });

    it("a blue ice dragon is not reused for a red fire dragon although its words overlap past the threshold: an image is drawn", async () => {
      const m = lookOverlap(NEED, BLUE);
      expect(m.score).toBeGreaterThanOrEqual(SPRITE_LOOK_MIN);
      expect(m.shared).toBeGreaterThanOrEqual(SPRITE_SHARED_MIN);
      const fetch = served();
      vi.stubGlobal("fetch", fetch);
      const r = await resolve(dragon(NEED), dragonPack(BLUE), { manifest: empty, maxImages: 1 });
      expect(fetch).not.toHaveBeenCalled();
      expect(r.images).toEqual(["sprite:player"]);
      expect(r.resolved.slots.player!.asset).toBe("gen:player");
      expect(r.counts.sprites).toBe(0);
    });

    it("the same colour named on both sides is reused", async () => {
      vi.stubGlobal("fetch", served());
      const r = await resolve(dragon(NEED), dragonPack("crimson dragon, huge wings, fire breath, scaly"), { manifest: empty, maxImages: 1 });
      expect(r.images).not.toContain("sprite:player");
      expect(r.counts.sprites).toBe(1);
    });

    it("a need that names no colour takes a sprite that names one, as before", async () => {
      vi.stubGlobal("fetch", served());
      const r = await resolve(dragon("dragon, huge wings, fire breath, scaly"), dragonPack(NEED), { manifest: empty, maxImages: 1 });
      expect(r.images).not.toContain("sprite:player");
      expect(r.counts.sprites).toBe(1);
    });

    it("a red need does not take a sprite whose look names no colour", async () => {
      const fetch = served();
      vi.stubGlobal("fetch", fetch);
      const r = await resolve(dragon(NEED), dragonPack("dragon, huge wings, fire breath, scaly"), { manifest: empty, maxImages: 1 });
      expect(fetch).not.toHaveBeenCalled();
      expect(r.images).toEqual(["sprite:player"]);
      expect(r.counts.sprites).toBe(0);
    });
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

describe("copying a sprite's bytes", () => {
  const url = "https://cdn.example/games/g1/player.png";
  it("keeps the reply's content type, or falls back by extension", async () => {
    expect(await fetchSprite(url, served())).toMatchObject({ type: "image/png", ext: "png", bytes: PNG });
    expect(await fetchSprite(url, served({ type: "image/webp" }))).toMatchObject({ type: "image/webp", ext: "webp" });
    expect(await fetchSprite(url, served({ type: null }))).toMatchObject({ type: "image/png", ext: "png" });
  });
  it("refuses relative and file URLs without fetching, failures, non-images and large files", async () => {
    const fetch = served();
    for (const u of ["assets/player.png", "file:///tmp/player.png", ""]) expect(await fetchSprite(u, fetch)).toHaveProperty("reason");
    expect(fetch).not.toHaveBeenCalled();
    expect(await fetchSprite(url, served({ status: 500 }))).toHaveProperty("reason");
    expect(await fetchSprite(url, served({ type: "application/json" }))).toHaveProperty("reason");
    expect(await fetchSprite(url, served({ length: SPRITE_COPY_MAX_BYTES + 1 }))).toHaveProperty("reason");
    expect(await fetchSprite(url, served({ type: null, bytes: new Uint8Array(SPRITE_COPY_MAX_BYTES + 1) }))).toHaveProperty("reason");
    expect(await fetchSprite("https://cdn.example/elsewhere.png", served())).toHaveProperty("reason");
  });
});
