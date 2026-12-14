/**
 * Library art for the fleshing-out round (docs/FLESHOUT.md, A2): food, seeds, armour,
 * notes, collectibles, crops and animals resolve to the art made for them.
 *
 * The specs are the two reference games with the same additions as the runtime's dev
 * variants (`packages/runtime/dev/flesh.ts`), built here so the pipeline does not import
 * the runtime.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { GameSpec, type AssetManifest, type Item } from "@gen/spec";
import { allNeeds, resolveAssetsOffline } from "./offline";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const NEW_KINDS = new Set(["food", "seed", "armor", "note", "collectible"]);

const item = (o: Partial<Item> & Pick<Item, "id" | "name" | "kind">, tags: string): Item => ({ desc: "", ref: "", n: 0, ...o, look: { tags } }) as Item;

/** Saltmarrow with a collectible, a note and armour; the look is the first item's, as in the dev variant. */
function cityVariant(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  const tags = s.items[0]!.look.tags;
  s.items.push(
    item({ id: "brass_gull", name: "Brass Gull", kind: "collectible" }, tags),
    item({ id: "torn_letter", name: "Torn Letter", kind: "note", ref: "read_letter" }, tags),
    item({ id: "vest", name: "Kevlar Vest", kind: "armor", n: 2 }, tags),
  );
  return GameSpec.parse(s);
}

/** Sundered Vale with food, a seed and its crop, a note, a collectible and an animal of every kind. */
function survivalVariant(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_sundered_vale!) as unknown as Record<string, unknown[]> & GameSpec;
  s.items.push(
    item({ id: "raw_venison", name: "Raw Venison", kind: "food", n: 1 }, "raw red meat"),
    item({ id: "roast_venison", name: "Roast Venison", kind: "food", n: 3 }, "roasted meat on the bone"),
    item({ id: "wheat", name: "Wheat", kind: "food", n: 2 }, "bundle of wheat"),
    item({ id: "wheat_seeds", name: "Wheat Seeds", kind: "seed", ref: "wheat_crop" }, "small pouch of seeds"),
    item({ id: "milk", name: "Milk", kind: "food", n: 2 }, "pail of milk"),
    item({ id: "raw_trout", name: "Raw Trout", kind: "food", n: 1 }, "silver trout"),
    item({ id: "old_coin", name: "Old Coin", kind: "collectible" }, "worn bronze coin"),
    item({ id: "miners_note", name: "Miner's Note", kind: "note", ref: "read_note" }, "folded paper note"),
  );
  (s.blocks as unknown[]).push({ id: "wheat_crop", name: "Wheat", kind: "crop", look: { tags: "golden wheat" }, tool: "hand", hardness: 1, solid: false, grow: 1, drops: [{ item: "wheat", n: 2 }] });
  (s as Record<string, unknown>).creatures = [
    { id: "red_deer", name: "Red Deer", kind: "prey", look: { tags: "red deer" }, regions: ["greenhollow"] },
    { id: "goat", name: "Ridge Goat", kind: "herd", look: { tags: "white goat" }, regions: ["greenhollow"], food: "wheat", gives: "milk" },
    { id: "fox", name: "Fox Pup", kind: "pet", look: { tags: "orange fox pup" }, regions: ["greenhollow"], food: "raw_venison", bite: 2 },
    { id: "wild_pony", name: "Wild Pony", kind: "steed", look: { tags: "shaggy pony" }, regions: ["greenhollow"], food: "wheat" },
    { id: "trout", name: "Trout", kind: "fish", look: { tags: "trout" } },
  ];
  return GameSpec.parse(s);
}

const city = cityVariant();
const survival = survivalVariant();

describe("fleshing-out art", () => {
  for (const [name, spec] of [["city", city], ["survival", survival]] as const) {
    it(`${name}: every slot resolves, and every new item and every animal has art of its own kind`, () => {
      const r = resolveAssetsOffline(spec, manifest, "");
      const { needs } = allNeeds(spec);
      expect(needs.filter((n) => !r.slots[n.key]?.asset).map((n) => n.key)).toEqual([]);
      for (const i of spec.items.filter((x) => NEW_KINDS.has(x.kind))) {
        const a = byId.get(r.slots[`item:${i.id}`]!.asset)!;
        expect(a.roles, i.id).toContain(i.kind);
      }
      for (const c of spec.creatures ?? []) {
        const s = r.slots[`creature:${c.id}`];
        expect(s, c.id).toBeTruthy();
        expect(byId.get(s!.asset)!.kind, c.id).toBe("creature");
        expect(r.assets[s!.asset], c.id).toBeTruthy();
      }
    });
  }

  it("picks the animal the look names, with alternates", () => {
    const r = resolveAssetsOffline(survival, manifest, "");
    const at = (k: string) => r.slots[k]!.asset;
    // The animal the look names; its animated strip (`_w`, idle and two walk frames) where the library has one.
    expect(at("creature:red_deer")).toBe("crt_red_deer_w");
    expect(at("creature:fox")).toBe("crt_red_fox_w");
    expect(at("creature:wild_pony")).toBe("crt_pony_w");
    expect(at("creature:trout")).toBe("crt_trout");
    expect(["crt_white_goat_w", "crt_mountain_goat_w"]).toContain(at("creature:goat"));
    expect(r.slots["creature:red_deer"]!.alts?.length).toBeGreaterThan(0);
    expect(byId.get(at("creature:wild_pony"))!.roles).toContain("steed");
  });

  it("picks the item the name and look describe", () => {
    const s = resolveAssetsOffline(survival, manifest, "").slots;
    expect(s["item:raw_venison"]!.asset).toBe("itm_raw_meat");
    expect(s["item:milk"]!.asset).toBe("itm_milk_pail");
    expect(s["item:wheat_seeds"]!.asset).toBe("itm_wheat_seed_pouch");
    expect(s["item:raw_trout"]!.asset).toBe("itm_raw_fish");
    expect(s["item:miners_note"]!.asset).toBe("itm_folded_note");
    expect(s["item:old_coin"]!.asset).toBe("itm_bronze_coin");
    const c = resolveAssetsOffline(city, manifest, "").slots;
    expect(c["item:vest"]!.asset).toBe("itm_ballistic_vest");
    expect(c["item:torn_letter"]!.asset).toBe("itm_torn_page");
  });

  it("crop blocks are drawn with crop art", () => {
    const s = resolveAssetsOffline(survival, manifest, "").slots["block:wheat_crop"]!;
    const a = byId.get(s.asset)!;
    expect(a.kind).toBe("prop");
    expect(a.roles).toEqual(expect.arrayContaining(["block", "crop"]));
    expect(a.id).toBe("prop_wheat_crop");
  });

});
