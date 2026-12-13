/**
 * #27: rooms match their signs. An interior's room pieces (`prop:<biome>:furniture:<place>`) resolve to
 * furniture of that kind of room from the real library, never another room's; the generic furniture slot
 * keeps leaving place pieces out.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { slot, type AssetManifest } from "@gen/spec";
import { allNeeds, resolveNeeds } from "./offline";
import { PLACE_TEXT } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));

/** Every asset a room piece may draw (the primary and its alternates), as the renderer pools them. */
function piece(biome: string, place: string): string[] {
  const key = slot.prop(biome, "furniture", place);
  // The need the slot enumeration writes for this key.
  const need = { key, kind: "prop" as const, text: `${PLACE_TEXT[place]} ${biome} furniture`, biome, role: "furniture", prefer: ["furniture"], world: true, genPriority: 0, place };
  const pick = resolveNeeds(manifest, [need]).get(key)!;
  return [pick.slot.asset, ...(pick.slot.alts ?? [])].filter(Boolean);
}

const has = (ids: string[], id: string) => ids.includes(id);

describe("room pieces fit their room (#27)", () => {
  it("a modern clinic has hospital beds, a shop its counter, a station lockers or desks", () => {
    const clinic = piece("downtown", "clinic");
    expect(clinic[0]).toBe("prop_hospital_bed");
    expect(clinic.every((id) => byId.get(id)!.tags.includes("bed") || byId.get(id)!.roles.includes("clinic"))).toBe(true);
    expect(piece("downtown", "shop")[0]).toBe("prop_shop_counter");
    const station = piece("downtown", "station");
    expect(station.every((id) => id === "prop_lockers" || id === "prop_office_desk")).toBe(true);
  });

  it("a home or a bar never gets another room's pieces", () => {
    for (const place of ["home", "hangout"]) {
      const ids = piece("downtown", place);
      expect(ids.length).toBeGreaterThan(0);
      for (const other of ["prop_hospital_bed", "prop_shop_counter", "prop_lockers", "prop_office_desk"]) expect(has(ids, other), `${place} ${other}`).toBe(false);
    }
    expect(piece("downtown", "hangout")).toContain("prop_downtown_cafe_table");
  });

  it("a biome with no pieces for the room keeps its own plain furniture", () => {
    const ids = piece("village", "clinic");
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(byId.get(id)!.biomes).toContain("village");
  });

  it("the reference city's safehouse asks for home pieces, and gets them", () => {
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    const need = allNeeds(spec).needs.find((n) => n.key === slot.prop("city", "furniture", "home"))!;
    expect(need).toBeDefined();
    expect(need.place).toBe("home");
    const pick = resolveNeeds(manifest, [need]).get(need.key)!;
    for (const id of [pick.slot.asset, ...(pick.slot.alts ?? [])]) expect(["prop_hospital_bed", "prop_shop_counter", "prop_lockers"]).not.toContain(id);
  });
});
