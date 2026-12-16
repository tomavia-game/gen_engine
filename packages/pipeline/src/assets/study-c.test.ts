/**
 * Round C of the playthrough study (2026-12-16), on the specs as stored (`docs/study/2026-12-16/data/<slug>/bundle.json`).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, entityNeeds, resolveNeeds, type OfflinePick } from "./offline";
import { settingOf } from "./setting";
import { AssetJob } from "./resolve";
import type { Run } from "../stages/context";
import { CostMeter } from "../providers/cost";
import { Deadline } from "../util/clock";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const stored = (slug: string): { spec: GameSpec; slots: Record<string, { asset?: string }> } => {
  const raw = JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-16/data", slug, "bundle.json"), "utf8"));
  return { spec: parseSpec(raw.spec), slots: raw.assets.slots };
};
const cache = new Map<string, Map<string, OfflinePick>>();
const picks = (slug: string) => cache.get(slug) ?? cache.set(slug, resolveNeeds(manifest, allNeeds(stored(slug).spec).needs)).get(slug)!;
const asset = (slug: string, key: string): Asset => byId.get(picks(slug).get(key)!.slot.asset)!;

describe("#238: a western's stagecoach is a stagecoach and a horse to ride is a horse (Dust and Iron, dry-gulch)", () => {
  it("the stored game had the box truck and the pack mule", () => {
    const { slots } = stored("dry-gulch");
    expect(slots["vehicle:stagecoach"]!.asset).toBe("veh_box_truck");
    expect(slots["vehicle:dusty_mare"]!.asset).toBe("veh_fb_pack_mule");
  });

  it("the Stagecoach, written as `heavy`, is drawn by the library's stagecoach and is not flagged", () => {
    const p = picks("dry-gulch").get("vehicle:stagecoach")!;
    expect(p.slot.asset).toBe("veh_fb_stagecoach");
    expect(p.kindMismatch).toBeUndefined();
    expect(p.poor).toBe(false);
  });

  it("every horse the game names is drawn by a horse, never a mule, camel or goat", () => {
    const { spec } = stored("dry-gulch");
    const horses = spec.vehicles!.filter((v) => v.kind === "mount");
    expect(horses.length).toBe(4);
    for (const v of horses) {
      const a = asset("dry-gulch", `vehicle:${v.id}`);
      expect(a.roles, `${v.name}: ${a.id}`).toContain("horse");
      for (const pack of ["mule", "camel", "goat", "deer", "dogs"]) expect(a.roles, `${v.name}: ${a.id}`).not.toContain(pack);
    }
  });

  it("a mule the game asks for is still a mule, and a riding goat a goat", () => {
    const { spec } = stored("dry-gulch");
    const v = spec.vehicles!.find((x) => x.id === "dusty_mare")!;
    const mule: GameSpec = { ...spec, vehicles: spec.vehicles!.map((x) => (x === v ? { ...x, name: "Old Pack Mule", look: { ...x.look, tags: "grey pack mule, long ears, saddlebags" } } : x)) };
    expect(resolveNeeds(manifest, allNeeds(mule).needs).get("vehicle:dusty_mare")!.slot.asset).toBe("veh_fb_pack_mule");
  });

  it("nothing in this frontier game is a modern motor vehicle, and a wrecked coach is a broken cart", () => {
    const { spec } = stored("dry-gulch");
    for (const v of spec.vehicles!) expect(asset("dry-gulch", `vehicle:${v.id}`).roles, v.name).not.toContain("modern");
    expect(asset("dry-gulch", "vehicle:_wreck_heavy").roles).toContain("cart");
  });

  it("the name rule leaves the reference city alone: every vehicle keeps its own kind's art", () => {
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    const p = resolveNeeds(manifest, allNeeds(spec).needs);
    for (const v of spec.vehicles!) {
      const a = byId.get(p.get(`vehicle:${v.id}`)!.slot.asset)!;
      expect(a.roles, `${v.name}: ${a.id}`).toContain(v.kind);
    }
  });
});

// keeps the import used by later describes
void entityNeeds;

describe("#231: a playful kitchen is not a dungeon and a temple (Ladle and Lid, kitchen-titans)", () => {
  const GRIM = /dungeon|crypt|temple|bone|skull|shackle|gallows|cage|chain|prayer|incense|offering|jailer|cell/;

  it("the stored game drew bones, shackles and prayer cushions", () => {
    const { slots } = stored("kitchen-titans");
    expect(slots["objtype:chest:dungeon"]!.asset).toBe("obj_chest_crypt");
    expect(slots["prop:dungeon:small"]!.asset).toBe("prop_dungeon_bones");
    expect(slots["prop:temple:furniture"]!.asset).toBe("prop_temple_prayer_cushions");
  });

  it("no backdrop, ground, prop, landmark or object of the game comes from a grim set", () => {
    const world = [...picks("kitchen-titans")].filter(([k]) => /^(prop|objtype|object|terrain|backdrop|cap|landmark):/.test(k));
    expect(world.length).toBeGreaterThan(30);
    for (const [key, p] of world) expect(p.slot.asset, key).not.toMatch(GRIM);
  });

  it("its chests, signs and doors are wood, and its props a light set's (the sweet shop, for a silly and warm tone)", () => {
    const p = picks("kitchen-titans");
    for (const key of ["objtype:chest:dungeon", "objtype:sign:dungeon", "objtype:door:dungeon", "objtype:door:temple"]) expect(p.get(key)!.slot.asset, key).toMatch(/_wood$/);
    for (const key of ["prop:dungeon:small", "prop:dungeon:wall", "prop:temple:furniture", "backdrop:dungeon:far", "terrain:temple:ground"]) expect(byId.get(p.get(key)!.slot.asset)!.biomes, key).toContain("candyland");
  });

  it("a kitchen with a serious tone falls back to the plain village set, and a real dungeon stays a dungeon", () => {
    const { spec } = stored("kitchen-titans");
    const grim: GameSpec = { ...spec, meta: { ...spec.meta, tone: "Tense and dark.", tagline: "Escape the kitchen before the chef finds you." } };
    const g = resolveNeeds(manifest, allNeeds(grim).needs);
    expect(byId.get(g.get("prop:dungeon:small")!.slot.asset)!.biomes).toContain("village");
    const dungeon: GameSpec = { ...spec, meta: { ...spec.meta, title: "Deep Keep", tagline: "Fight three monsters under the keep." }, regions: spec.regions.map((r, i) => ({ ...r, name: i ? "The Sunken Shrine" : "The Lower Cells" })) };
    const d = resolveNeeds(manifest, allNeeds(dungeon).needs);
    expect(d.get("objtype:chest:dungeon")!.slot.asset).toBe("obj_chest_crypt");
    expect(byId.get(d.get("prop:dungeon:small")!.slot.asset)!.biomes).toContain("dungeon");
  });
});

describe("#55, #57, #176 in round C: what was still owed", () => {
  it("a man with no creature in his look is a person: Rafa the old well-digger is not a mole (oasis-keepers)", () => {
    expect(stored("oasis-keepers").slots["npc:rafa"]!.asset).toBe("npc_mole_digger");
    const a = asset("oasis-keepers", "npc:rafa");
    expect(a.id).not.toBe("npc_mole_digger");
    expect(a.roles).not.toContain("animal");
    expect(asset("oasis-keepers", "portrait:rafa").id).toBe(a.id);
  });

  it("a creature the library draws by name is found by it: Pip the shrimp is the shrimp shopkeeper, not a human baker (tide-knight)", () => {
    expect(stored("tide-knight").slots["npc:pip"]!.asset).toBe("npc_baker");
    expect(asset("tide-knight", "npc:pip").id).toBe("npc_shrimp_shopkeeper");
  });

  it("an enemy or boss that is a thing the library has no picture of is reported, so a picture is made: the Shredder, the confetti, the dust devil", () => {
    for (const [slug, key, word] of [["paper-fox", "boss:the_shredder", /shredder/], ["paper-fox", "enemy:confetti_swarm", /bits/], ["oasis-keepers", "boss:simoom", /devil/]] as const) {
      const p = picks(slug).get(key)!;
      expect(p.kindMismatch, key).toMatch(word);
      expect(p.poor, key).toBe(true);
    }
    // Art that is the thing is not reported: the paper crane, the inkwell.
    expect(picks("paper-fox").get("enemy:paper_crane")!.kindMismatch).toBeUndefined();
    expect(picks("paper-fox").get("enemy:inkwell")!.kindMismatch).toBeUndefined();
  });

  it("a named sight drawn by something else is reported: the Sleeping Whale and the Lantern Altar (tide-knight)", () => {
    expect(picks("tide-knight").get("landmark:sleeping_whale")!.kindMismatch).toMatch(/whale/);
    expect(picks("tide-knight").get("landmark:lantern_altar")!.kindMismatch).toMatch(/altar/);
    expect(picks("tide-knight").get("landmark:pips_stall")!.kindMismatch).toBeUndefined();
  });

  it("the hero is of the game's own subject: the sunken library's bookbinder is the Archive Librarian (#176)", () => {
    expect(stored("sunken-library").slots.player!.asset).toBe("chr_sky_pilot");
    expect(asset("sunken-library", "player").id).toBe("chr_archive_librarian");
    expect(asset("sunken-library", "portrait:player").id).toBe("chr_archive_librarian");
  });

  it("a desert place is sand and adobe: the Signal Tower Dunes are not green ruins, the canyon town not a brick old town", () => {
    const dunes = [...picks("oasis-keepers")].filter(([k]) => /^(prop|terrain|backdrop|cap):ruins/.test(k) || k === "cap:ruins");
    expect(dunes.length).toBeGreaterThan(10);
    const off = dunes.filter(([k, p]) => !byId.get(p.slot.asset)!.biomes.includes("desert") && k !== "prop:ruins:structure");
    expect(off.map(([k, p]) => `${k}=${p.slot.asset}`)).toEqual([]);
    const town = picks("redline-canyon");
    expect(town.get("terrain:city:facade")!.slot.asset).toBe("tex_fb_facade_adobe");
    expect(town.get("prop:city:light")!.slot.asset).not.toBe("prop_city_gas_lamp");
    expect(town.get("terrain:city:road")!.slot.asset).not.toBe("tex_city_road");
    expect(town.get("prop:meadow:tall")!.slot.asset).not.toMatch(/blossom/);
    // The neon strip keeps its own downtown set.
    expect(byId.get(town.get("terrain:downtown:facade")!.slot.asset)!.biomes).toContain("downtown");
  });

  it("the measure: of the 107 slots round C's documents call wrong, at most 17 keep their picture unreported", () => {
    // docs/feedback/streams/i-art/roundc-wrong.json is the list compiled from the seven published games' documents.
    const list = JSON.parse(readFileSync(path.join(root, "docs/feedback/streams/i-art/roundc-wrong.json"), "utf8")) as { slug: string; slot: string | null; stored: string }[];
    const slots = list.filter((e) => e.slot);
    expect(slots.length).toBe(107);
    const still = slots.filter((e) => {
      const p = picks(e.slug).get(e.slot!);
      return p && p.slot.asset === e.stored && !p.poor && !p.kindMismatch;
    });
    expect(still.length, still.map((e) => `${e.slug} ${e.slot}`).join(", ")).toBeLessThanOrEqual(17);
  });
});

describe("#146 again (round B's Rain Ring Courier, stored): a ring station is a station all through", () => {
  const raw = JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14-b/bundles/ringside-couriers.json"), "utf8"));
  const spec = parseSpec(raw.spec);
  const p = resolveNeeds(manifest, allNeeds(spec).needs);
  const at = (key: string) => byId.get(p.get(key)!.slot.asset)!;

  it("the stored game had brick facades, a precinct house and a taxi", () => {
    expect(raw.assets.slots["terrain:city:facade"].asset).toBe("tex_fb_facade_old_town_brick");
    expect(raw.assets.slots["vehicle:cab_pod"].asset).toBe("veh_taxi");
  });

  it("its setting is science fiction although six districts are written as city, harbor and downtown", () => {
    expect(settingOf(spec)).toBe("scifi");
  });

  it("streets, places and passers-by come from the station set", () => {
    for (const d of ["city", "harbor", "suburbs", "downtown", "factory"]) expect(at(`terrain:${d}:facade`).biomes, d).toContain("space_station");
    for (const key of ["poi:safehouse:city", "poi:clinic:city", "poi:station:downtown", "poi:dock:harbor", "ped:dock_hand"]) expect(at(key).roles, key).toContain("scifi");
  });

  it("its cab, cargo hauler and patrol cruiser are the future's, and its doctor is a doctor", () => {
    expect(at("vehicle:cab_pod").id).toBe("veh_fb_pod_cab");
    expect(at("vehicle:cargo_hauler").roles).toContain("scifi");
    expect(at("vehicle:patrol_cruiser").roles).toEqual(expect.arrayContaining(["scifi", "police"]));
    expect(`${at("npc:doc_juno").name} ${at("npc:doc_juno").tags.join(" ")}`.toLowerCase()).toMatch(/doctor|medic|nurse/);
  });
});

describe("#61 in round C: the picture goes to the final boss before a minor enemy", () => {
  // Fox Fold (paper-fox): six pictures went to minor things while the Shredder, the named final boss, kept a brass
  // boiler engine that nothing had flagged. Sunward Dunes (oasis-keepers): the one picture went to a minor enemy
  // while Simoom was a heap of letters. The queue was right; the boss was never in it, because its pick was "ok".
  async function firstSprites(slug: string, cap: number) {
    const { spec } = stored(slug);
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter);
    const json = models.json.bind(models);
    models.json = (async (req: { label: string }) => (req.label === "asset_match" ? { picks: [] } : json(req as never))) as typeof models.json;
    const { host } = fakeHost({ manifest, env: { MAX_IMAGES_PER_GAME: String(cap) } });
    const run = { host, models, meter, clock, deadline: new Deadline(clock, 600_000), prompt: "a test game", gameId: "g", seed: 7, axes: {}, preferences: [], timings: {}, notes: [], log: () => {}, progress: async () => {} } as unknown as Run;
    const job = new AssetJob(run);
    job.startEarly(spec);
    const fin = await job.finish(spec);
    return { images: models.images.filter((x) => x.startsWith("sprite:")), fin };
  }

  it("Fox Fold: with room for two pictures, one is the Shredder", async () => {
    const { images, fin } = await firstSprites("paper-fox", 3);
    expect(images).toContain("sprite:boss:the_shredder");
    expect(fin.resolved.slots["boss:the_shredder"]!.asset).toBe("gen:boss:the_shredder");
  });

  it("Sunward Dunes: the first picture made is Simoom, before the Mudback Brute", async () => {
    const { images } = await firstSprites("oasis-keepers", 2);
    expect(images[0]).toBe("sprite:boss:simoom");
  });
});

describe("#173: a wrecked hover-bike, boat or cart has a wreck of its own shape", () => {
  it("Rain Ring Courier (hover-bikes and a barge) resolves a hover wreck and a boat wreck beside the car's", () => {
    const spec = parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14-b/bundles/ringside-couriers.json"), "utf8")).spec);
    const p = resolveNeeds(manifest, allNeeds(spec).needs);
    expect(byId.get(p.get("vehicle:_wreck_hover")!.slot.asset)!.roles).toEqual(expect.arrayContaining(["wreck", "hover"]));
    expect(byId.get(p.get("vehicle:_wreck_boat")!.slot.asset)!.roles).toEqual(expect.arrayContaining(["wreck", "boat"]));
    expect(p.get("vehicle:_wreck_car")).toBeDefined();
  });

  it("a game without such vehicles asks for no such wreck", () => {
    expect(picks("dry-gulch").has("vehicle:_wreck_hover")).toBe(false);
    expect(picks("dry-gulch").has("vehicle:_wreck_boat")).toBe(false);
    expect(byId.get(picks("dry-gulch").get("vehicle:_wreck_cart")!.slot.asset)!.roles).toContain("cart");
  });
});

describe("round C, two items stream B's records named", () => {
  it("a horse to buy is shown by a horseshoe, not car keys (Dust and Iron's Swift Mustang)", () => {
    expect(stored("dry-gulch").slots["item:fast_horse"]!.asset).toBe("itm_car_keys_red");
    expect(asset("dry-gulch", "item:fast_horse").id).toBe("itm_horseshoe_token");
  });

  it("a car badge is a badge, not a car (Canyon Heat's Chrome Hood Ornaments)", () => {
    const p = picks("redline-canyon").get("item:chrome_hood_ornaments")!;
    expect(p.slot.asset).toBe("itm_badge");
    expect(p.kindMismatch).toBeUndefined();
  });
});
