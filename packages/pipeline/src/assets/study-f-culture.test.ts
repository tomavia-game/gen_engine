import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { baseCoverage } from "../visuals/base";
import { askedFor, cultureOf, originsOf, standing, thinArtNote } from "./culture";
import { allNeeds, referencedAssets, resolveAssetsOffline, resolveNeeds } from "./offline";
import { otherAges } from "./setting";
import { themeArtBiome } from "./slots";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const stored = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`docs/study/2026-12-23/bundles/${slug}.json`, root), "utf8")).spec);
const specs = { egypt: stored("pharaoh-tiles"), japan: stored("ronin-bridge"), museum: stored("museum-night") };
const draw = (spec: GameSpec) => {
  const picks = resolveNeeds(library, allNeeds(spec).needs);
  return {
    picks,
    one: (key: string): Asset => byId.get(picks.get(key)!.slot.asset)!,
    seen: (key: string): Asset[] => [picks.get(key)!.slot.asset, ...(picks.get(key)!.slot.alts ?? []).slice(0, 4)].map((id) => byId.get(id)!),
  };
};
const egypt = draw(specs.egypt), japan = draw(specs.japan), museum = draw(specs.museum);
const EUROPEAN = /half-timbered|timber-frame|tavern|cottage|manor|pumpkin|fireplace|knight/i;

describe("the culture of a game and of a picture", () => {
  it("is read from the game's own words", () => {
    expect(cultureOf(specs.egypt)).toBe("egyptian");
    expect(cultureOf(specs.japan)).toBe("east_asian");
    expect(cultureOf(specs.museum)).toBeUndefined();
  });

  it("is not claimed by one stray word, nor in a present-day game", () => {
    const say = (synopsis: string) => cultureOf({ ...specs.museum, meta: { ...specs.museum.meta, title: "Night Shift", tagline: "Climb.", synopsis } });
    expect(say("Find the scarab in the old tower.")).toBeUndefined();
    expect(say("Steal a pharaoh's mask from a modern museum.")).toBeUndefined();
    expect(say("Cross the pyramid and gather each scarab.")).toBe("egyptian");
  });

  it("is read from a picture's roles first, then its words, then its set", () => {
    const art = (over: Partial<Asset>): Asset => ({ ...library.assets.find((a) => a.kind === "prop")!, name: "Plain Thing", tags: [], desc: "", roles: ["light"], biomes: ["desert"], ...over });
    expect(originsOf(art({}))).toEqual([]);
    expect(originsOf(art({ biomes: ["temple"] }))).toEqual(["east_asian"]);
    expect(originsOf(art({ biomes: ["temple"], roles: ["light", "egyptian"] }))).toEqual(["egyptian"]);
    expect(originsOf(art({ name: "Samurai Stand" }))).toEqual(["east_asian"]);
    expect(originsOf(art({ roles: ["poi", "western"] }))).toEqual(["frontier"]);
    expect(originsOf(art({ name: "Half-Timbered Shop" }))).toEqual(["european"]);
    expect(standing(art({ roles: ["medieval"] }), { culture: "egyptian", text: "a hall" })).toBe("foreign");
    expect(standing(art({ roles: ["medieval"] }), { text: "a hall" })).toBe("neutral");
    expect(standing(art({ name: "Samurai Stand" }), { culture: "egyptian", text: "a visiting samurai" })).toBe("neutral");
    expect(askedFor(art({ name: "Samurai Stand" }), { culture: "east_asian", text: "a young samurai" })).toBe(true);
  });
});

describe("no picture of another culture while a neutral or fitting one exists", () => {
  for (const [name, game, spec] of [["Egypt", egypt, specs.egypt], ["Japan", japan, specs.japan]] as const) {
    it(name, () => {
      const alone = (n: { role?: string; artBiome?: string; biome?: string }) => library.assets.filter((a) => a.kind === "backdrop" && a.roles.includes(n.role!) && a.biomes.includes((n.artBiome ?? n.biome!) as Asset["biomes"][number])).length < 2;
      const wrong = allNeeds(spec).needs.filter((n) => !n.sameAs && game.picks.get(n.key)?.slot.asset).flatMap((n) => {
        if (n.key.startsWith("backdrop:") && alone(n)) return [];
        const hit = game.seen(n.key).find((a) => standing(a, n) === "foreign");
        return hit ? [`${n.key}: ${hit.id}`] : [];
      });
      expect(wrong).toEqual([]);
    });
  }

  it("keeps the shortlist the model chooses from clean as well", () => {
    for (const spec of [specs.egypt, specs.japan]) {
      const picks = resolveNeeds(library, allNeeds(spec).needs);
      for (const n of allNeeds(spec).needs) for (const c of n.world ? [] : picks.get(n.key)!.candidates) expect(standing(c.asset, n), `${n.key} ${c.asset.id}`).not.toBe("foreign");
    }
  });
});

describe("ancient Egypt (#298)", () => {
  it("draws its halls from the desert set, never the East Asian temple", () => {
    expect(themeArtBiome(specs.egypt, "temple")).toBe("desert");
    for (const key of egypt.picks.keys()) {
      if (!/^(prop|landmark|backdrop|object|objtype):/.test(key)) continue;
      for (const a of egypt.seen(key)) expect(`${a.name} ${a.desc}`.toLowerCase(), key).not.toMatch(/pagoda|red paper lantern|guardian|curved roof|silk banner/);
    }
    expect(egypt.one("prop:temple:structure").biomes).toContain("desert");
    expect(egypt.one("prop:temple:structure").roles).toContain("egyptian");
  });

  it("draws a cat as a cat and the apprentice as no samurai", () => {
    expect(egypt.one("npc:miu").kind).toBe("creature");
    expect(egypt.one("npc:miu").roles).toContain("cat");
    expect(egypt.one("npc:tia").tags).not.toContain("samurai");
  });
});

describe("feudal Japan (#317, #55)", () => {
  it("draws the bandit lord without guns or the Wild West", () => {
    const roles = japan.one("boss:kuroda").roles;
    for (const r of ["gun", "western", "frontier"]) expect(roles).not.toContain(r);
  });

  it("draws the samurai hero as a samurai", () => expect(japan.one("player").tags).toContain("samurai"));

  it("draws the village and the castle from the East Asian set", () => {
    for (const part of ["structure", "light", "furniture", "wall"]) for (const biome of ["village", "castle"]) {
      const key = `prop:${biome}:${part}`;
      if (!japan.picks.has(key)) continue;
      for (const a of japan.seen(key)) expect(`${a.name} ${a.desc}`, key).not.toMatch(EUROPEAN);
      for (const a of japan.seen(key)) expect(originsOf(a), `${key} ${a.id}`).toContain("east_asian");
    }
    expect(japan.seen("prop:village:light").some((a) => a.tags.includes("paper"))).toBe(true);
    expect(japan.one("item:stone_lantern").tags).not.toContain("pumpkin");
    expect(originsOf(japan.one("landmark:tribute_shrine"))).toContain("east_asian");
  });
});

describe("landmarks (#309)", () => {
  it("finds the named thing in another plain set when the place has none", () => {
    for (const a of museum.seen("landmark:fountain_of_swans")) expect(a.name).toMatch(/fountain/i);
  });

  it("puts the place's own sign where nothing related exists, never an unrelated building", () => {
    for (const id of ["skylight_hatch", "rope_line", "lantern_case"]) {
      const a = museum.one(`landmark:${id}`);
      expect(a.roles, id).toContain("sign");
      expect(a.roles, id).not.toContain("object");
      expect(museum.picks.get(`landmark:${id}`)!.poor).toBe(true);
    }
  });

  it("lists them as poor in the visual plan, and asks for no image", () => {
    const cover = baseCoverage(specs.museum, resolveAssetsOffline(specs.museum, library, "/"), library);
    const row = cover.all.find((x) => x.slot === "landmark:skylight_hatch")!;
    expect(row).toMatchObject({ how: "poor", outcome: "not_eligible", name: "Skylight Hatch" });
    expect(row.why).toMatch(/hatch drawn by/);
    expect(cover.all.some((x) => x.slot === "landmark:fountain_of_swans")).toBe(false);
  });
});

describe("the age of a regional game", () => {
  it("ranks other ages down once the game's words name its own", () => {
    const say = (synopsis: string) => ({ ...specs.museum, meta: { ...specs.museum.meta, title: "Ash Keep", tagline: "Climb.", synopsis } });
    const knights = say("A knight wins back the crown of a fallen kingdom.");
    expect(otherAges(knights)).toEqual(expect.arrayContaining(["frontier", "modern", "scifi"]));
    expect(allNeeds(knights).needs.find((n) => n.key.startsWith("boss:") || n.key === "player")).toHaveProperty("avoid");
    expect(otherAges(specs.museum)).toEqual([]);
  });
});

describe("the creator's line", () => {
  it("says when the library has little art of the game's culture", () => {
    const plain = { ...library, assets: library.assets.filter((a) => !a.roles.includes("egyptian")) };
    expect(thinArtNote(specs.egypt, resolveAssetsOffline(specs.egypt, plain, "/"), plain)).toMatch(/few pictures of ancient Egypt/);
    expect(thinArtNote(specs.museum, resolveAssetsOffline(specs.museum, library, "/"), library)).toBeUndefined();
  });

  it("falls silent once most of what is drawn is of that culture", () => {
    const resolved = resolveAssetsOffline(specs.egypt, library, "/");
    expect(thinArtNote(specs.egypt, resolved, library)).toBeUndefined();
    const own = { ...library, assets: library.assets.map((a) => ({ ...a, roles: [...a.roles, "egyptian"] })) };
    expect(thinArtNote(specs.egypt, { ...resolved, assets: referencedAssets(own, resolved.slots) }, own)).toBeUndefined();
  });
});
