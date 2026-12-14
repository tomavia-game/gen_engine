/**
 * Issue #58 (playthrough study of 2026-12-14, round A): the library had no art for kinds the study's prompts
 * asked for (a goat to ride, a scarecrow hero, crows, a hotel's desk, safe and fireplace, a small brass owl).
 * For each such slot of the study's own specs this checks two things: on the library as it was before the
 * feedback round's art (every asset whose batch starts with `fb_` left out) the pick is flagged poor, and on
 * today's library the pick is the named kind and is not poor. So the check fails on the old library and would
 * fail again if the art were removed.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type AssetManifest } from "@gen/spec";
import { allNeeds, resolveNeeds, type OfflinePick } from "./offline";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const before: AssetManifest = { ...manifest, assets: manifest.assets.filter((a) => !a.source.batch.startsWith("fb_")) };
const byId = new Map(manifest.assets.map((a) => [a.id, a]));

/** slot key, then a word the picked asset's name, tags or roles must carry. */
const GAPS: Record<string, [key: string, kind: RegExp][]> = {
  "sky-shepherd": [["vehicle:bramble", /goat/], ["vehicle:cloudhorn", /goat/], ["npc:barley", /goat/], ["vehicle:breeze_skiff", /sail|skimmer/]],
  "pumpkin-watch": [["player", /scarecrow/], ["enemy:night_crow", /crow/]],
  "hotel-heron": [["landmark:front_desk", /desk/], ["landmark:empty_safe", /safe/], ["landmark:lobby_fireplace", /fireplace/], ["landmark:room_of_lady_vane", /door/]],
  "clockwork-mouse": [["enemy:owlet", /owl/], ["boss:brass_owl", /owl/], ["landmark:chime_bells", /bell/]],
};

describe("#58: the library covers the kinds the study's prompts asked for", () => {
  for (const [slug, slots] of Object.entries(GAPS)) {
    const needs = allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data", slug, "bundle.json"), "utf8")).spec)).needs;
    let now: Map<string, OfflinePick>, then: Map<string, OfflinePick>;
    const both = () => { now ??= resolveNeeds(manifest, needs); then ??= resolveNeeds(before, needs); };
    for (const [key, kind] of slots) {
      it(`${slug} ${key} is drawn as ${kind.source}, and was a poor match before the art existed`, () => {
        both();
        expect(then.get(key)!.poor, "on the library as it was").toBe(true);
        const pick = now.get(key)!;
        const a = byId.get(pick.slot.asset)!;
        expect(`${a.name} ${a.tags.join(" ")} ${a.roles.join(" ")}`.toLowerCase()).toMatch(kind);
        expect(pick.poor).toBe(false);
        expect(pick.kindMismatch).toBeUndefined();
      });
    }
  }
});

/**
 * Issue #129: Fog and Rye's Doyle Flat, a two-storey brick flat, was drawn by a fire hydrant, which the open world
 * then stood up at landmark size beside the start. A landmark whose words name a building is drawn by building-scale
 * art (three tiles or taller), never by street furniture.
 */
describe("#129: a landmark that is a building is drawn by a building", () => {
  const needs = allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data/cannery-row/bundle.json"), "utf8")).spec)).needs;
  const BUILDING = /\b(flat|bar|shop|station|warehouse|tower|depot|boathouse)\b/;
  const buildings = needs.filter((n) => n.key.startsWith("landmark:") && BUILDING.test(n.text.split(",")[0]!.toLowerCase()));

  it("Fog and Rye: every building landmark gets building-scale art; Doyle Flat is a brick house", () => {
    expect(buildings.length).toBeGreaterThan(6);
    const now = resolveNeeds(manifest, needs);
    for (const n of buildings) expect(byId.get(now.get(n.key)!.slot.asset)!.tiles, n.key).toBeGreaterThanOrEqual(3);
    const flat = byId.get(now.get("landmark:doyle_flat")!.slot.asset)!;
    expect(`${flat.name} ${flat.tags.join(" ")}`.toLowerCase()).toMatch(/house|flat|apartment|tenement/);
    expect(flat.id).not.toMatch(/hydrant/);
  });
});

/**
 * Round B's job records (2026-12-14): kinds several live games asked for and were given something else (a reindeer
 * to ride was a grey horse, a fishing rod a grappling hook, the parka heroine a space cadet). With the art drawn,
 * the stored round B specs pick it; on the library without this round's art each of these slots is another asset.
 */
describe("round B: the recurring kinds its games asked for are in the library and are picked", () => {
  const WANT: Record<string, [key: string, asset: string][]> = {
    "ice-shelf": [["player", "chr_fb_parka_heroine"], ["vehicle:wild_reindeer_mount", "veh_fb_riding_reindeer"], ["item:fish_rod", "itm_fishing_rod"], ["item:snow_block", "itm_snow_block"], ["item:copper_ore", "itm_copper_ore"]],
    "pumpkin-watch": [["item:moon_pumpkin", "itm_jack_o_lantern"]],
    "cannery-row": [["item:liquor_crate", "itm_liquor_crate"], ["vehicle:rusty_coupe", "veh_fb_vintage_coupe_2"]],
    "ringside-couriers": [["vehicle:dock_barge", "veh_fb_cargo_barge"], ["item:boost_coil", "itm_coil_module"]],
    "drowned-archive": [["player", "chr_archive_librarian"]],
  };
  for (const [slug, slots] of Object.entries(WANT)) {
    it(`${slug}: ${slots.map((s) => s[0]).join(", ")}`, () => {
      const needs = allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14-b/bundles", `${slug}.json`), "utf8")).spec)).needs;
      const now = resolveNeeds(manifest, needs);
      for (const [key, asset] of slots) {
        expect(now.get(key)!.slot.asset, key).toBe(asset);
        expect(now.get(key)!.poor, key).toBe(false);
      }
    });
  }
});

describe("round B: a wild district with named places has walls and roofs of its own biome", () => {
  // Last Light Ice in the real player: the sled shop and the cabins were suburban houses and the radio mast's
  // building a concrete tower, because districts of style shore, wilds, highlands and wasteland asked for no facade
  // and the renderer drew its procedural city block.
  it("Last Light Ice: the snow and mountain districts resolve a facade and a roof from their own sets", () => {
    const needs = allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14-b/bundles/ice-shelf.json"), "utf8")).spec)).needs;
    const now = resolveNeeds(manifest, needs);
    for (const biome of ["snow", "mountain"]) for (const part of ["facade", "roof"]) {
      const pick = now.get(`terrain:${biome}:${part}`);
      expect(pick, `terrain:${biome}:${part}`).toBeDefined();
      expect(byId.get(pick!.slot.asset)!.biomes, pick!.slot.asset).toContain(biome);
    }
  });
});

describe("#195, #194: gathering blocks of a cold place are cold-place things", () => {
  // Last Light Ice, round B in the real player: the Frost Moss block was the Tall Pale Grass (warm grass tufts all
  // over an ice shelf, one filling the first-person view) and the Driftwood Pile a grove of bare dead trees. The
  // cause was missing art: the library's only plant blocks were grass, a berry bush and crops.
  const needs = allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14-b/bundles/ice-shelf.json"), "utf8")).spec)).needs;

  it("Frost Moss is moss, Driftwood Pile a pile of driftwood, Snow Berry a snowy shrub", () => {
    const now = resolveNeeds(manifest, needs);
    expect(now.get("block:frost_moss")!.slot.asset).toBe("prop_frost_moss");
    expect(now.get("block:driftwood_pile")!.slot.asset).toBe("prop_driftwood_pile");
    expect(now.get("block:snow_berry")!.slot.asset).toBe("prop_snowy_berry_shrub");
  });

  it("on the library as it was, the moss was grass and the pile a dead tree", () => {
    const old: AssetManifest = { ...manifest, assets: manifest.assets.filter((a) => a.source.batch !== "fb_blocks_cold") };
    const then = resolveNeeds(old, needs);
    expect(then.get("block:frost_moss")!.slot.asset).toBe("prop_tall_pale_grass");
    expect(then.get("block:driftwood_pile")!.slot.asset).toBe("prop_bare_dead_tree");
  });

  it("no warm-country fixture or study game takes the cold blocks", () => {
    const cold = new Set(manifest.assets.filter((a) => a.source.batch === "fb_blocks_cold").map((a) => a.id));
    for (const slug of ["sky-shepherd", "pumpkin-watch"]) {
      const picks = resolveNeeds(manifest, allNeeds(parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data", slug, "bundle.json"), "utf8")).spec)).needs);
      for (const [key, p] of picks) if (key.startsWith("block:")) expect(cold.has(p.slot.asset), `${slug} ${key} = ${p.slot.asset}`).toBe(false);
    }
  });
});
