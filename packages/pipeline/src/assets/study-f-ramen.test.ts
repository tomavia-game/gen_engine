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
    expect(id("item:farm_egg")).toBe("itm_eggs");
    expect(id("item:sea_kelp")).toBe("prop_beach_seaweed");
    expect(id("item:iron_stove")).toBe("prop_snow_stove");
    expect(art("item:big_basket").name).toMatch(/basket/i);
    expect(id("item:swim_ring")).toBe("prop_harbor_life_ring");
  });

  it("draws a ground prop at the size of an item", () => {
    for (const key of ["item:sea_kelp", "item:iron_stove", "item:big_basket"]) expect(art(key).tiles * (picks.get(key)!.slot.scale ?? 1), key).toBeLessThan(0.8);
  });

  it("draws a plain parcel, listed as the wrong kind, when no picture shows the thing", () => {
    const watch = item("Pocket Watch", "round silver pocket watch, chain, cracked glass face");
    const p = pick(watch);
    expect(p.slot.asset).toBe("itm_hidden_package");
    expect(p.poor).toBe(true);
    expect(p.kindMismatch).toBe("a watch drawn by Hidden Package");
    const oars = pick(item("Ferry Oars", "pair of long wooden oars, brass tips", "key"));
    expect(byId.get(oars.slot.asset)!.roles).not.toContain("key");
    expect(oars.kindMismatch).toMatch(/^an oar drawn by/);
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
    for (const key of ["object:lantern_one", "object:lantern_two", "object:lantern_three"]) expect(id(key)).toBe("prop_temple_paper_lantern");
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
    expect(art("landmark:festival_stage").roles).toContain("sign");
  });
});
