/**
 * Issue #146 (playthrough study of 2026-12-14): Rain Courier, "a neon ring station", was drawn as a red-brick old
 * town: brick terraces, cobbles and gas lamps. A game set aboard a station draws its street districts from the
 * space station kit. The first describe goes through `resolveAssetsOffline` only, so it can be run on the round's
 * base commit, where it fails (the kit exists in the library; the picker did not use it).
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { resolveAssetsOffline } from "./offline";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const spec = parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data/ringside-couriers/bundle.json"), "utf8")).spec);

describe("#146 through the old entry point: a station's streets are decks", () => {
  const slots = resolveAssetsOffline(spec, manifest, "").slots;
  const biomesOf = (key: string) => byId.get(slots[key]?.asset ?? "")?.biomes ?? [];

  it("Rain Courier: road, sidewalk, facade and roof of every street district come from the station kit", () => {
    for (const district of ["city", "harbor", "downtown"]) for (const part of ["road", "sidewalk", "facade", "roof"]) {
      expect(biomesOf(`terrain:${district}:${part}`), `terrain:${district}:${part} = ${slots[`terrain:${district}:${part}`]?.asset}`).toContain("space_station");
    }
    expect(slots["terrain:city:facade"]!.asset).not.toMatch(/brick|old_town/);
  });

  it("Rain Courier: the street light is not a gas lamp", () => {
    expect(slots["prop:city:light"]!.asset).not.toMatch(/gas_lamp/);
    expect(biomesOf("prop:city:light")).toContain("space_station");
  });
});

describe("#146: the rule speaks only for games set aboard a station", () => {
  it("no fixture and no other study game draws station decks for its streets", () => {
    const others = ["cannery-row", "sky-shepherd", "hotel-heron", "pumpkin-watch", "clockwork-mouse", "drowned-archive"].map((s) => parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data", s, "bundle.json"), "utf8")).spec));
    for (const g of [...Object.values(FIXTURES), ...others]) {
      const s = resolveAssetsOffline(g!, manifest, "").slots;
      for (const [key, v] of Object.entries(s)) {
        if (!/^terrain:(city|harbor|downtown|suburbs):/.test(key)) continue;
        expect(byId.get(v.asset ?? "")?.biomes ?? [], `${g!.meta.title} ${key}`).not.toContain("space_station");
      }
    }
  });
});
