import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import type { AssetManifest, GameSpec } from "@gen/spec";
import { allNeeds, paintShift, resolveAssetsOffline } from "./offline";
import { openNeeds, paintHue, wreckSlot } from "./open";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const city = OPEN_FIXTURES.open_saltmarrow!;
const survival = OPEN_FIXTURES.open_sundered_vale!;
const pick = (spec: GameSpec, key: string) => {
  const r = resolveAssetsOffline(spec, manifest, "");
  const s = r.slots[key];
  expect(s, key).toBeTruthy();
  return { slot: s!, asset: byId.get(s!.asset)! };
};

describe("open-world slots", () => {
  for (const [name, spec] of Object.entries(OPEN_FIXTURES) as [string, GameSpec][]) {
    it(`${name}: every slot resolves`, () => {
      const { needs } = allNeeds(spec);
      const r = resolveAssetsOffline(spec, manifest, "");
      expect(needs.filter((n) => !r.slots[n.key]?.asset).map((n) => n.key)).toEqual([]);
      for (const s of Object.values(r.slots)) for (const id of [s.asset, ...(s.alts ?? [])]) expect(r.assets[id], id).toBeTruthy();
    });
  }

  it("lists nothing new for games that are not open worlds", () => {
    for (const spec of Object.values(REGIONAL_FIXTURES) as GameSpec[]) expect(openNeeds(spec)).toEqual([]);
  });

  it("vehicles get a directional set of their kind, never a wreck, painted toward the look", () => {
    for (const v of city.vehicles!) {
      const { asset } = pick(city, `vehicle:${v.id}`);
      expect(asset.kind).toBe("vehicle");
      expect(asset.dirs, v.id).toBe(5);
      expect(asset.roles).toContain(v.kind);
      expect(asset.roles).not.toContain("wreck");
    }
    expect(pick(city, "vehicle:watch_cruiser").asset.roles).toContain("police");
    for (const c of ["car", "heavy", "bike"] as const) expect(pick(city, wreckSlot(c)).asset.frames.wreck).toBeTruthy();
    expect(paintHue("small yellow hatchback car")).toBe(52);
    expect(paintHue("black sports coupe with purple trim")).toBeUndefined();
    const red = { ...manifest.assets[0]!, hue: 0, hueShare: 0.6, colors: ["#cc2222", "#333333"] };
    expect(paintShift({ ...red, colors: ["#3060c0"] }, 215)).toBe(0);
    expect(paintShift(red, 215)).toBe(-145);
    expect(paintShift({ ...red, hueShare: 0.1 }, 215)).toBe(0);
  });

  it("pedestrians are modern civilians in a city game", () => {
    for (const p of city.peds!) expect(pick(city, `ped:${p.id}`).asset.roles).toEqual(expect.arrayContaining(["npc", "civilian"]));
  });

  it("blocks resolve by kind: trees and stations to props, rock and ore to block textures", () => {
    expect(pick(survival, "block:oak_tree").asset.roles).toContain("tall");
    expect(pick(survival, "block:workbench").asset.roles).toContain("station");
    expect(pick(survival, "block:furnace").asset.frames.on).toBeTruthy();
    expect(pick(survival, "block:bed").asset.roles).toContain("bed");
    for (const id of ["stone_rock", "coal_rock", "iron_rock", "sunstone_rock", "delve_seal", "ash_seal", "plank_wall", "cobble_wall"]) {
      const { asset } = pick(survival, `block:${id}`);
      expect(asset.kind, id).toBe("texture");
      expect(asset.roles, id).toContain("block");
    }
    expect(pick(survival, "block:iron_rock").asset.id).toBe("tex_blk_iron_ore");
    expect(pick(survival, "block:sunstone_rock").asset.id).toBe("tex_blk_sunstone_ore");
  });

  it("points of interest use their set piece, and street terrain falls back sensibly", () => {
    expect(pick(city, "poi:garage:city").asset.roles).toEqual(expect.arrayContaining(["poi", "garage"]));
    expect(pick(city, "poi:dock:harbor").asset.roles).toEqual(expect.arrayContaining(["poi", "dock"]));
    expect(pick(city, "terrain:downtown:road").asset.id).toBe("tex_downtown_road");
    // The harbour's own facade, of those drawn as one clean storey.
    const facade = pick(city, "terrain:harbor:facade").asset;
    expect(facade.biomes).toContain("harbor");
    expect(facade.roles).toEqual(expect.arrayContaining(["facade", "storey"]));
    // The factory has no street art of its own: its road falls back to its own path.
    const road = pick(city, "terrain:factory:road").asset;
    expect(road.roles.includes("road") || (road.roles.includes("path") && road.biomes.includes("factory"))).toBe(true);
    // Wild districts get a natural road that suits their biome.
    expect(pick(survival, "terrain:meadow:road").asset.id).toBe("tex_road_dirt_road");
  });

  it("guns prefer gun art and city games prefer the modern cast", () => {
    expect(pick(city, "weapon:pistol").asset.id).toBe("wpn_pistol");
    expect(pick(city, "proj:watch_gunner").asset.id).toBe("prj_bullet_tracer");
    expect(pick(city, "weapon:smg").asset.roles).toContain("ranged_auto");
    expect(pick(city, "item:pistol_ammo").asset.roles).toContain("ammo");
    expect(pick(city, "item:chits").asset.roles).toContain("currency");
    expect(pick(city, "enemy:watch_officer").asset.roles).toContain("modern");
    expect(pick(survival, "item:iron_pick").asset.roles).toEqual(expect.arrayContaining(["tool", "pick", "tier3"]));
  });
});
