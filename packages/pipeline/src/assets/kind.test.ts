/**
 * kind.ts: what kind of thing a slot's look names, and whether an asset is that kind (issues #55, #57, #87).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AssetManifest } from "@gen/spec";
import { figureOf, fitsFigure } from "./figure";
import { fitsKind, kindOf, styleOf } from "./kind";
import type { SlotNeed } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const A = (id: string) => byId.get(id)!;

const need = (key: string, text: string, extra: Partial<SlotNeed> = {}): SlotNeed => ({ key, kind: "item", text, prefer: [], world: false, genPriority: 0, ...extra });

describe("kindOf: the head noun of the look and the name", () => {
  it("reads an object's name first and its look when the name says nothing", () => {
    expect(kindOf(need("item:liquor_crate", "Liquor Crate wooden crate stamped with a rye label", { name: "Liquor Crate" }))!.groups).toEqual(["crate"]);
    expect(kindOf(need("item:static_grenades", "Static Grenades static grenades box", { name: "Static Grenades" }))!.groups).toEqual(["bomb"]);
    // "Lantern Oil" is oil, not a lantern: a name's head is its last word.
    expect(kindOf(need("item:lantern_oil", "Lantern Oil small glass flask of amber oil", { name: "Lantern Oil" }))!.groups).toEqual(["bottle"]);
    // A container of something is that something; a cloud of bees is bees.
    expect(kindOf(need("item:rounds", "Revolver Rounds small cardboard box of brass cartridges", { name: "Revolver Rounds" }))!.groups).toEqual(["ammo"]);
    const bees = kindOf(need("enemy:bumble", "drifting cloud of tiny sleepy bees", { kind: "enemy", name: "Bumble Drift" }))!;
    expect(bees.groups).not.toContain("cloud");
    expect(bees.figure?.species).toBe("insect");
  });

  it("a body is not what it wears: an enemy in black armour is a person, not a suit of armour", () => {
    const riot = kindOf(need("enemy:riot_cop", "heavy black armor, large glowing blue riot shield", { kind: "enemy", name: "Riot Cop" }))!;
    expect(riot.groups).toEqual(["police"]);
    expect(riot.figure?.species).toBe("human");
    expect(fitsKind(A("enm_m_riot_officer"), riot)).toBe(true);
    expect(fitsKind(A("enm_haunted_armor"), riot)).toBe(false);
  });

  it("an asset that holds a thing is not the thing; a name's modifier is not its kind", () => {
    const gun = kindOf(need("item:revolver", "Revolver six-shot revolver, worn wooden grip", { name: "Revolver" }))!;
    expect(fitsKind(A("itm_machine_pistol_magazine"), gun)).toBe(false);
    expect(fitsKind(A("wpn_revolver"), gun)).toBe(true);
    const bike = kindOf(need("item:comet_bike", "Comet Bike sleek magenta hover-bike", { name: "Comet Bike" }))!;
    expect(fitsKind(A("itm_motorbike_helmet"), bike)).toBe(false);
  });

  it("a law vehicle needs police art and a civilian one never takes it", () => {
    const law = kindOf(need("vehicle:interceptor", "Interceptor black low interceptor, red light bar", { kind: "vehicle", name: "Interceptor", prefer: ["fast_car", "siren", "police"] }))!;
    expect(fitsKind(A("veh_police_cruiser"), law)).toBe(true);
    expect(fitsKind(A("veh_muscle_car"), law)).toBe(false);
    const cab = kindOf(need("vehicle:ring_cab", "Ring Cab yellow boxy cab", { kind: "vehicle", name: "Ring Cab", prefer: ["car"] }))!;
    expect(fitsKind(A("veh_police_cruiser"), cab)).toBe(false);
    expect(fitsKind(A("veh_taxi"), cab)).toBe(true);
  });
});

describe("figure: age, catalogue names and proportions", () => {
  it("a grown-up is never drawn by child art", () => {
    expect(figureOf("Stout bearded human, leather apron").age).toBe("adult");
    expect(fitsFigure(A("npc_raincoat_boy"), figureOf("round man in a patched wool cap, salt-crusted beard"))).toBe(false);
  });

  it("reads a creature named anywhere in a catalogue name", () => {
    expect(fitsFigure(A("npc_scholar_dragon"), { species: "human" })).toBe(false);
    expect(fitsFigure(A("npc_hedgehog_shopkeeper"), { species: "human" })).toBe(false);
    // "Sheep Villager" is a sheep; a sheep farmer in a look is a person.
    expect(fitsFigure(A("npc_sheep_farmer"), { species: "sheep" })).toBe(true);
    expect(figureOf("old sheep farmer with a crook").species).toBe("human");
  });

  it("tells the first library's chibi people from the adult casts", () => {
    expect(styleOf(A("npc_queen"))).toBe("chibi");
    expect(styleOf(A("chr_young_mage"))).toBe("chibi");
    expect(styleOf(A("chr_m_doctor"))).toBe("adult");
    expect(styleOf(A("chr_fb_washerwoman"))).toBe("adult");
  });
});
