import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { baseCoverage } from "../visuals/base";
import { carriesWeapon, mustBeUnarmed } from "./armed";
import { cultureOf, everyday, standing } from "./culture";
import { itemRank } from "./items";
import { allNeeds, referencedAssets, resolveNeeds } from "./offline";
import type { SlotNeed } from "./slots";

const root = new URL("../../../../", import.meta.url);
const library = JSON.parse(readFileSync(new URL("library/manifest.json", root), "utf8")) as AssetManifest;
const byId = new Map(library.assets.map((a) => [a.id, a]));
const stored = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(new URL(`docs/study/2026-12-23/bundles/${slug}.json`, root), "utf8")).spec);
const ramen = stored("ramen-run");
const needs = allNeeds(ramen).needs;
const picks = resolveNeeds(library, needs);
const id = (key: string) => picks.get(key)!.slot.asset;
const all = (key: string) => [id(key), ...(picks.get(key)!.slot.alts ?? [])];
const art = (key: string): Asset => byId.get(id(key))!;
const item = (name: string, look: string, kind = "quest"): SlotNeed => ({ key: "item:x", kind: "item", text: `${name} ${look}`, prefer: [kind], world: false, genPriority: 0, group: "item", name, look });
const pick = (need: SlotNeed) => resolveNeeds(library, [need]).get(need.key)!;

describe("Lantern Broth: the people", () => {
  it("gives nobody a weapon their look does not name", () => {
    expect(id("npc:grandpa_taro")).toBe("npc_jpn_elder");
    expect(id("npc:mabel")).toBe("npc_jpn_market_woman");
    expect(id("portrait:mabel")).toBe("npc_jpn_market_woman");
    for (const n of needs.filter(mustBeUnarmed)) expect(carriesWeapon(art(n.key)), n.key).toBe(false);
  });

  it("leaves the weapon to a look or a calling that has one", () => {
    const who = (text: string, key = "npc:x", peace = false) => mustBeUnarmed({ key, kind: "character", text, peace });
    expect(who("elderly man, wooden cane")).toBe(true);
    expect(who("old ranger, green cloak")).toBe(false);
    expect(who("tall woman, long spear")).toBe(false);
    expect(who("young woman, apron", "player")).toBe(false);
    expect(who("young woman, apron", "player", true)).toBe(true);
    expect(carriesWeapon(byId.get("npc_old_ranger")!)).toBe(true);
    expect(carriesWeapon({ ...byId.get("npc_farmer")!, name: "Waiter", tags: ["bow tie"], desc: "A waiter in a bow tie." })).toBe(false);
  });
});

describe("Lantern Broth: the items", () => {
  it("draws the thing the name says, whatever its game kind", () => {
    expect(id("item:fresh_noodles")).toBe("itm_noodle_box");
    expect(id("item:farm_egg")).toBe("itm_brown_egg");
    expect(id("item:sea_kelp")).toBe("itm_green_kelp");
    expect(id("item:iron_stove")).toBe("itm_iron_stove");
    expect(id("item:big_basket")).toBe("itm_wicker_basket");
    expect(id("item:paper_lantern")).toBe("itm_paper_lantern");
    expect(id("item:lantern_charm")).toBe("itm_lantern_charm");
    expect(id("item:swim_ring")).toBe("prop_harbor_life_ring");
  });

  it("draws a ground prop at the size of an item", () => {
    expect(art("item:swim_ring").kind).toBe("prop");
    expect(art("item:swim_ring").tiles * (picks.get("item:swim_ring")!.slot.scale ?? 1)).toBeLessThan(0.8);
  });

  it("draws a plain parcel, listed as the wrong kind, when no picture shows the thing", () => {
    const p = pick(item("Door Hinge", "small brass hinge, two plates"));
    expect(p.slot.asset).toBe("itm_hidden_package");
    expect(p.poor).toBe(true);
    expect(p.kindMismatch).toBe("a hinge drawn by Hidden Package");
    const hinge = pick(item("Ferry Hinge", "small brass hinge, two plates", "key"));
    expect(byId.get(hinge.slot.asset)!.roles).not.toContain("key");
    expect(hinge.kindMismatch).toMatch(/^a hinge drawn by/);
  });

  it("draws the things that were a plain parcel by their own picture", () => {
    const shows: [string, string, string][] = [
      ["Pocket Watch", "round silver pocket watch, chain, cracked glass face", "itm_pocket_watch"],
      ["Ferry Oars", "pair of long wooden oars, brass tips", "itm_pair_of_oars"],
      ["Lost Spectacles", "small round wire glasses, cracked left lens", "itm_spectacles"],
      ["Reading Glasses", "thin gold reading glasses", "itm_spectacles"],
      ["Hare Pelt", "hare pelt", "itm_animal_pelt"],
      ["Sand Pile", "small pile of yellow sand", "itm_yellow_sand"],
      ["Bowl of Ramen", "steaming ramen bowl, noodles, egg", "itm_ramen_bowl"],
      ["Cooking Pot", "black iron cooking pot, lid", "itm_cooking_pot"],
      ["Fishing Net", "folded rope fishing net", "itm_fishing_net"],
      ["Ladle", "long steel ladle", "itm_soup_ladle"],
    ];
    for (const [name, look, want] of shows) {
      const p = pick(item(name, look));
      expect([p.slot.asset, p.kindMismatch], name).toEqual([want, undefined]);
    }
  });

  it("keeps those pictures to the things they show", () => {
    expect(pick(item("Storm Lantern", "dented black lantern, warm yellow glow, wire handle")).slot.asset).not.toBe("itm_paper_lantern");
    expect(pick(item("Sling Stones", "small pile of smooth grey stones")).slot.asset).not.toBe("itm_yellow_sand");
    expect(pick(item("Soup", "steaming bowl of soup", "heal")).slot.asset).toBe("itm_soup_bowl");
  });

  it("names such an item to the creator", () => {
    const slots = { "item:iron_stove": { asset: "itm_iron_key" } };
    const rows = baseCoverage(ramen, { base: "", slots, assets: referencedAssets(library, slots) }, library);
    expect(JSON.stringify(rows)).toContain("a stove drawn by Iron Key");
  });

  it("keeps the kind as the tie-breaker", () => {
    expect(byId.get(pick(item("Vault Key", "heavy key", "key")).slot.asset)!.roles).toContain("key");
    expect(byId.get(pick(item("Coins", "small round gold coins", "currency")).slot.asset)!.roles).toContain("currency");
    const stove = item("Iron Stove", "small black cast iron stove", "key");
    expect(itemRank(stove, byId.get("prop_snow_stove")!)).toBeGreaterThan(itemRank(stove, byId.get("itm_iron_key")!));
  });
});

describe("Lantern Broth: the place", () => {
  it("is everyday Japan: its houses and lanterns, never its armoury", () => {
    expect(cultureOf(ramen)).toBe("east_asian");
    expect(everyday(ramen)).toBe(true);
    expect(everyday(stored("ronin-bridge"))).toBe(false);
    expect(everyday(stored("museum-night"))).toBe(false);
    const daily = { culture: "east_asian" as const, daily: true, text: "village structure" };
    expect(standing(byId.get("prop_jpn_tiled_house")!, daily)).toBe("own");
    expect(standing(byId.get("prop_jpn_castle_keep")!, daily)).toBe("foreign");
    expect(standing(byId.get("prop_jpn_spear_rack")!, daily)).toBe("foreign");
    expect(standing(byId.get("itm_noodle_box")!, daily)).toBe("neutral");
    const houses = all("prop:village:structure").map((x) => byId.get(x)!);
    expect(houses.every((a) => a.roles.includes("east_asian"))).toBe(true);
    for (const [key, p] of picks) for (const x of [p.slot.asset, ...(p.slot.alts ?? [])]) expect(byId.get(x)?.name ?? "", key).not.toMatch(/samurai|katana|sword|spear|armou?r|castle gate|shrine gate/i);
  });

  it("is not claimed by one dish in a game set elsewhere, nor in a neon one", () => {
    const base = stored("museum-night");
    const say = (synopsis: string) => cultureOf({ ...base, meta: { ...base.meta, title: "Night Shift", tagline: "Climb.", synopsis, tone: "calm" } });
    expect(say("Bring the guard a bowl of ramen.")).toBeUndefined();
    expect(say("Carry ramen, mochi and onigiri through a neon city.")).toBeUndefined();
    expect(say("Carry ramen, mochi and onigiri up the hill.")).toBe("east_asian");
  });

  it("hangs paper lanterns where the festival lanterns stand", () => {
    for (const key of ["object:lantern_one", "object:lantern_two", "object:lantern_three"]) expect(id(key)).toBe("obj_torch_jpn_paper_lantern");
    expect(Object.keys(byId.get("obj_torch_jpn_paper_lantern")!.frames)).toEqual(Object.keys(byId.get("obj_torch_wood")!.frames));
  });

  it("draws the stall, the stage and the boat by their own pictures only", () => {
    for (const [key, want] of [["landmark:ramen_stall", "prop_jpn_ramen_stall"], ["landmark:festival_stage", "prop_jpn_festival_stage"], ["landmark:wrens_boat", "prop_fishing_boat"]] as const) {
      expect(all(key), key).toEqual([want]);
      expect([picks.get(key)!.poor, picks.get(key)!.kindMismatch], key).toEqual([false, undefined]);
    }
  });

  it("gives two stalls two pictures and keeps both out of the scenery", () => {
    expect(id("landmark:ramen_stall")).not.toBe(id("landmark:mabels_market_stall"));
    for (const key of ["landmark:ramen_stall", "landmark:mabels_market_stall"]) {
      expect(art(key).name).toMatch(/stall/i);
      expect(all("prop:village:structure")).not.toContain(id(key));
    }
  });

  it("puts nets and ropes in a village its name calls a harbour, and no cranes", () => {
    const near = ["bush", "container", "furniture", "small"].flatMap((r) => all(`prop:village:${r}`));
    expect(near).toContain("prop_harbor_fishing_nets");
    expect(near.join(" ")).not.toMatch(/crane|forklift|oil_drum|container_stack/);
    const inland = resolveNeeds(library, allNeeds({ ...ramen, regions: ramen.regions.map((r) => (r.biome === "village" ? { ...r, name: "Hill Village" } : r)) }).needs);
    expect([...inland].filter(([k]) => k.startsWith("prop:village:")).flatMap(([, p]) => [p.slot.asset, ...(p.slot.alts ?? [])]).join(" ")).not.toContain("prop_harbor_");
  });
});

describe("a landmark without a picture of its own", () => {
  const sight = (name: string, look: string, biome: string, thing: string[]): SlotNeed => ({ key: "landmark:x", kind: "prop", text: `${name} ${look}`, biome, prefer: ["structure", "building"], world: true, genPriority: 0, thing, named: name });
  it("takes the same broad kind of thing before a sign", () => {
    expect(pick(sight("Pip's Stall", "small market stall, red striped awning, crates of coconuts", "beach", ["stall"])).slot.asset).toMatch(/stall/);
    expect(pick(sight("Old Well", "round mossy stone well, rusty bucket", "haunted", ["well"])).slot.asset).toMatch(/well/);
    expect(pick(sight("Summit Campfire", "small stone ring campfire, warm orange flames", "mountain", ["campfire"])).slot.asset).toMatch(/fire|brazier/);
  });
  it("still ends in a sign when nothing is of its kind", () => {
    expect(pick(sight("Duchess Stage", "raised honeycomb stage, gold curtain", "farm", ["stage"])).slot.asset).toMatch(/sign/);
  });
  it("gives a throne of ice, roots or coral to a place or a look that has it, and the plain throne to the rest", () => {
    const throne = (look: string, biome: string) => pick(sight("Old Throne", look, biome, ["throne"])).slot.asset;
    expect(throne("seat of jagged blue ice", "snow")).toBe("prop_ice_throne");
    expect(throne("seat of jagged blue ice", "mountain")).toBe("prop_ice_throne");
    expect(throne("knotted roots, green moss", "haunted")).toBe("prop_root_throne");
    expect(throne("pink coral, shells", "underwater")).toBe("prop_coral_throne");
    expect(throne("black basalt, lava cracks", "volcano")).toBe("prop_castle_throne");
    expect(throne("grey stone, banners", "mountain")).toBe("prop_castle_throne");
  });
  it("draws a wreck only for a wreck", () => {
    expect(pick(sight("Sam's Boat", "small blue boat, white sail", "beach", ["boat"])).slot.asset).toBe("prop_fishing_boat");
    expect(pick(sight("The Wrecked Boat", "broken hull in the sand", "beach", ["boat"])).slot.asset).toBe("prop_beach_wrecked_boat");
  });
  it("keeps the ramen stall out of a village elsewhere", () => {
    const stall = pick(sight("Tilly's Ramen Stall", "wooden stall, red awning", "village", ["stall"]));
    expect([stall.slot.asset, ...(stall.slot.alts ?? [])].join(" ")).not.toContain("_jpn_");
  });
});
