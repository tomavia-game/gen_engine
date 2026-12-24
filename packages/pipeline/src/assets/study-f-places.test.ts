import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { thinArtNote } from "./culture";
import { SKIN_TURN, assetFigure, figureOf, skinHue } from "./figure";
import { allNeeds, resolveAssetsOffline, resolveNeeds } from "./offline";
import { indoorBackdrop } from "./setting";
import { isStrayWreck } from "./sights";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const game = (slug: string) => {
  const spec: GameSpec = parseSpec(JSON.parse(readFileSync(new URL(`docs/study/2026-12-23/bundles/${slug}.json`, root), "utf8")).spec);
  const picks = resolveNeeds(library, allNeeds(spec).needs);
  return { spec, picks, one: (key: string): Asset => byId.get(picks.get(key)!.slot.asset)! };
};
const raft = game("palm-castaway"), engine = game("engine-nine"), cell = game("white-cell"), roofs = game("rooftop-post"), station = game("derelict-nine"), safari = game("savanna-lens");

describe("street parts the renderer can draw (#351)", () => {
  it.each([["Raft Home", raft], ["Engine Nine", engine], ["Golden Hour Safari", safari]] as const)("%s: every road, pavement, facade and roof carries its own part's role", (_, g) => {
    const wrong = [...g.picks.keys()].filter((k) => /^terrain:[^:]+:(road|sidewalk|facade|roof)$/.test(k)).filter((k) => !g.one(k).roles.includes(k.split(":")[2]!));
    expect(wrong).toEqual([]);
  });

  it("a jungle temple is mossy stone, a volcano's houses are stone, and neither is brick", () => {
    expect(raft.one("terrain:temple:facade").id).toBe("tex_fb_facade_jungle_stone");
    expect(raft.one("terrain:volcano:facade").roles).toContain("stone");
  });

  it("a hall of iron veins is no shipwreck", () => {
    const wreck = byId.get("prop_poi_shipwreck")!;
    expect(raft.one("landmark:iron_vein_hall").id).not.toBe(wreck.id);
    expect(raft.one("poi:ruin:temple").id).not.toBe(wreck.id);
    expect(isStrayWreck(wreck, "dark stone hall")).toBe(true);
    expect(isStrayWreck(wreck, "old shipwreck on the sand")).toBe(false);
  });
});

describe("a person is known by clothes when no word names one (#55)", () => {
  it("the castaway of Raft Home is a human", () => {
    expect(figureOf("young castaway, torn white shirt").species).toBe("human");
    expect(figureOf("torn white shirt, rolled blue trousers, red headband, barefoot").species).toBe("human");
    expect(figureOf("small fox, red scarf, blue jacket").species).toBe("fox");
    expect(figureOf("round blob, red scarf").species).toBe("slime");
    expect(assetFigure(raft.one("player")).head.species).toBe("human");
  });
});

describe("places and cars are what their names say (#309)", () => {
  it("Engine Nine: a bakery, a water tower, a school that is a building, a truck that is no tanker", () => {
    expect(engine.one("landmark:old_bakery").id).toBe("prop_village_bakery");
    expect(engine.one("landmark:water_tower").id).toBe("prop_factory_water_tower");
    expect(engine.one("landmark:maple_school").name).toMatch(/house|school/i);
    expect(engine.one("vehicle:engine_nine").name).not.toMatch(/tanker|tow|garbage|tractor/i);
  });
});

describe("rooftops, mailboxes and key cards (#317, #55)", () => {
  it("a street of rooftops is a city, not a garden", () => {
    for (const k of ["backdrop:village:far", "prop:village:tall", "terrain:village:ground"]) expect(roofs.one(k).biomes, k).toContain("city");
    expect(roofs.one("landmark:post_office_roof").id).not.toBe("prop_poi_town_well");
  });
  it("a mailbox is a mailbox", () => {
    for (const k of ["object:mailbox_bakery", "object:mailbox_fruit", "object:mailbox_bell", "landmark:bakery_mailbox"]) expect(roofs.one(k).id, k).toBe("prop_suburbs_mailbox");
  });
  it("two access cards are two cards, in their colours", () => {
    expect(station.one("item:blue_access_card").id).toBe("itm_keycard_blue");
    expect(station.one("item:red_access_card").id).toBe("itm_keycard_red");
    expect(station.one("item:crew_log").roles).not.toContain("wood");
  });
});

describe("the inside of a body (#55)", () => {
  it("is said to be a stand-in, and its germs are blobs", () => {
    expect(thinArtNote(cell.spec, resolveAssetsOffline(cell.spec, library, "/"), library)).toBe("The art library has no pictures of the inside of a body, so its places are drawn as an alien forest and a volcano.");
    expect(thinArtNote(station.spec, resolveAssetsOffline(station.spec, library, "/"), library)).toBeUndefined();
    expect(assetFigure(cell.one("enemy:rod_germ")).head.species).toBe("slime");
  });
});

describe("a deck of a station has no sky (#337)", () => {
  it("Hollow Orbit: every far picture is a room, and the plants stay", () => {
    for (const k of station.picks.keys()) if (/^backdrop:/.test(k)) expect(station.one(k).id, k).not.toMatch(/bg_alien|bg_space_station_(far|mid)/);
    expect(station.one("prop:alien:tall").biomes).toContain("alien");
  });
  it("a region the text places outside keeps its own, and so does a game on the ground", () => {
    const moon = { ...station.spec, regions: station.spec.regions.map((r) => (r.biome === "alien" ? { ...r, name: "Moon Surface" } : r)) };
    expect(indoorBackdrop(moon, "alien", "far")).toBeUndefined();
    expect(indoorBackdrop(roofs.spec, "village", "far")).toBeUndefined();
    expect(indoorBackdrop(raft.spec, "jungle", "far")).toBeUndefined();
  });
});

describe("a colour turn never moves skin (#344)", () => {
  const art = (id: string) => byId.get(id)!;
  it("a person or an animal takes none, a thing still does", () => {
    expect(skinHue(art("npc_hotel_porter"), 180)).toBe(0);
    expect(skinHue(art("npc_hotel_porter"), -SKIN_TURN)).toBe(-SKIN_TURN);
    expect(skinHue(art("enm_fb_street_thug"), 120)).toBe(0);
    expect(skinHue(art("crt_lion"), 90)).toBe(0);
    expect(skinHue(art("enm_alien_blob"), 120)).toBe(120);
    expect(skinHue(art("veh_box_truck"), 180)).toBe(180);
  });
  it("nor does the one that tells apart two characters who share a picture", () => {
    for (const g of [raft, engine, cell, roofs, station, safari]) for (const [k, p] of g.picks) if (/^(player|npc|portrait|ped)/.test(k)) expect(Math.abs(p.slot.hue ?? 0), k).toBeLessThanOrEqual(SKIN_TURN);
  });
});
