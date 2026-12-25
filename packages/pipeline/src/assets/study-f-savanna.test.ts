import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { cultureOf, ofSetting, originsOf, standing } from "./culture";
import { allNeeds, resolveNeeds } from "./offline";
import { judgeLook, type SpriteLook } from "../visuals/judge";
import type { SlotNeed } from "./slots";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const stored = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`docs/study/2026-12-23/bundles/${slug}.json`, root), "utf8")).spec);
const spec = stored("savanna-lens");
const { needs } = allNeeds(spec);
const picks = resolveNeeds(library, needs);
const one = (key: string): Asset => byId.get(picks.get(key)!.slot.asset)!;
const GARDEN = /blossom|cherry|rose|tulip|sunflower|lavender|hedge|birch|pine|cottage|castle|windmill|clover|berry|mushroom|cactus/i;

describe("a savanna is read from the game's own words (#342)", () => {
  const say = (synopsis: string) => cultureOf({ ...spec, meta: { ...spec.meta, title: "Long Day", tagline: "Go.", synopsis }, regions: spec.regions.map((r) => ({ ...r, name: "Field" })) });
  it("and not from one stray word, a zoo or another setting", () => {
    expect(cultureOf(spec)).toBe("african_savanna");
    expect(say("Cross the savanna to the sea.")).toBe("african_savanna");
    expect(say("A safari to photograph lions.")).toBe("african_savanna");
    expect(say("Reach the watering hole before the bandits.")).toBeUndefined();
    expect(say("Free the lion and the elephant.")).toBeUndefined();
    expect(say("Feed the African elephants at the city zoo.")).toBeUndefined();
    expect(cultureOf(stored("palm-castaway"))).toBeUndefined();
  });
});

describe("Golden Hour Safari is drawn as a savanna", () => {
  it("with no garden, European or frontier piece in its scenery or its places", () => {
    const wrong = needs.filter((n) => /^(prop|landmark|poi):/.test(n.key)).flatMap((n) => {
      const p = picks.get(n.key)!;
      return [p.slot.asset, ...(n.key.startsWith("prop:") ? p.slot.alts ?? [] : [])].map((id) => byId.get(id)!).filter((a) => GARDEN.test(a.name) || standing(a, n) === "foreign").map((a) => `${n.key} ${a.id}`);
    });
    expect(wrong).toEqual([]);
  });

  it("with its own trees, ground, houses and sights", () => {
    for (const k of ["prop:meadow:tall", "prop:forest:tall", "prop:meadow:bush", "terrain:meadow:floor", "terrain:forest:floor", "terrain:meadow:road", "terrain:meadow:facade"]) expect(originsOf(one(k)), k).toContain("african_savanna");
    expect(one("landmark:lion_rock").id).toBe("prop_sav_lion_rock");
    expect(one("landmark:eagle_ledge").id).toBe("prop_sav_eagle_ledge");
    expect(one("landmark:tall_grove").id).toBe("prop_sav_acacia_grove");
    expect(one("landmark:rhino_wallow").id).toBe("prop_sav_muddy_waterhole");
    for (const id of ["lion", "giraffe", "elephant", "owl", "eagle"]) expect(one(`object:${id}_blind`).roles, id).toContain("blind");
  });

  it("with the animals its text names", () => {
    expect(one("npc:moyo").id).toBe("crt_elephant_calf");
    expect(one("enemy:grumpy_buffalo").id).toBe("enm_sav_cape_buffalo");
    expect(one("enemy:hidden_leopard").id).toBe("enm_sav_leopard");
    expect(one("enemy:baboon_troop").id).toBe("enm_sav_baboon");
    expect(one("vehicle:old_jeep").id).toBe("veh_fb_rust_pickup");
  });
});

describe("a creature slot gets the animal it names", () => {
  const creature = (name: string, look: string, culture?: SlotNeed["culture"]): string => {
    const need: SlotNeed = { key: "creature:x", kind: "creature", text: `${name} ${look}`, name, biome: "meadow", prefer: ["herd", "animal", "animated"], world: false, genPriority: 0, group: "creature", ...(culture ? { culture } : {}) };
    return resolveNeeds(library, [need]).get("creature:x")!.slot.asset;
  };
  const cases: [string, string, string][] = [
    ["Lion Pride", "golden lions resting in the shade", "crt_lion"], ["Giraffe Herd", "tall spotted giraffes", "crt_giraffe"], ["Elephant Family", "big grey elephants with tusks", "crt_elephant"],
    ["White Rhino", "pale heavy rhino with a long horn", "crt_white_rhino"], ["Zebra Herd", "black and white stripes", "crt_zebra"], ["Crowned Eagle", "brown eagle with a crest", "crt_crowned_eagle"],
    ["Hippo", "round grey hippo in the mud", "crt_hippo"], ["Antelope", "slim tan antelope with curved horns", "crt_gazelle"],
  ];
  it.each(cases)("%s", (name, look, id) => {
    expect(creature(name, look, "african_savanna")).toBe(id);
    expect(creature(name, look)).toBe(id);
  });

  it("and savanna art stays out of every other game that names no such animal", () => {
    expect(ofSetting(library, { text: "a brown horse" }).assets.some((a) => a.roles.includes("african_savanna"))).toBe(false);
    expect(ofSetting(library, { text: "a stone lion statue" }).assets.filter((a) => a.roles.includes("african_savanna")).every((a) => a.kind === "creature" || a.kind === "enemy")).toBe(true);
    expect(creature("Tabby", "small orange cat")).not.toMatch(/lion/);
  });
});

describe("the judge of a made picture has no word for a lion", () => {
  const need: SlotNeed = { key: "enemy:lion", kind: "enemy", text: "Lion golden lion with a brown mane", name: "Lion", prefer: [], world: false, genPriority: 0 };
  const seen: SpriteLook = { figures: "one", body: "animal", species: "cat", sex: "unclear", age: "unclear", object: "none", limbs: "legs", trade: "none" };
  it("so an animal it calls by another name is no wrong kind, and a person still is", () => {
    expect(judgeLook(spec, need, seen)).toBeUndefined();
    expect(judgeLook(spec, need, { ...seen, body: "person", species: "none", sex: "man", age: "adult" })).toBeDefined();
  });
});
