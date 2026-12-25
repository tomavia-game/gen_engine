import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_FIGHT_PLACES, GEN_ONE_COPY, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { doubledItems, placementIssues, placesOutsideFight, sealedItems } from "./placement";

const stored = (slug: string): GameSpec =>
  parseSpec((JSON.parse(readFileSync(path.join(__dirname, `../../../docs/study/2026-12-23/bundles/${slug}.json`), "utf8")) as { spec: unknown }).spec);
const atVersion = (spec: GameSpec, gen: number): GameSpec => ({ ...spec, meta: { ...spec.meta, gen } });
const night = stored("museum-night");
const tiles = stored("pharaoh-tiles");

describe("a key item lies in one place (#307, #261)", () => {
  it("names the three cards and the painting in the museum as stored, and nothing in its new build", () => {
    expect(doubledItems(night, buildWorld(night)).map((d) => d.item).sort()).toEqual(["blue_key_card", "gold_key_card", "red_key_card", "the_lantern_girl"]);
    const next = atVersion(night, GEN_ONE_COPY);
    expect(placementIssues(next, buildWorld(next))).toEqual([]);
  });
});

describe("a key item lies in one place in side view too (#307)", () => {
  it("names the doubles of Hollow Orbit in a version 2 world, and nothing in the new build", () => {
    const orbit = stored("derelict-nine");
    expect(doubledItems(orbit, buildWorld(atVersion(orbit, 2))).map((d) => d.item).sort()).toEqual(["blue_access_card", "jetpack", "red_access_card"]);
    expect(placementIssues(orbit, buildWorld(orbit))).toEqual([]);
  });
});

describe("no needed item is sealed (#299)", () => {
  it("names the scarab by Senu's Tent as stored, spare copies or not, and nothing in the new build", () => {
    expect(sealedItems(tiles, buildWorld(tiles)).map((s) => [s.item, s.copy.area, Math.floor(s.copy.spawn.x), Math.floor(s.copy.spawn.y)])).toEqual([["golden_scarab", "sand_gate", 56, 39]]);
    const next = atVersion(tiles, GEN_ONE_COPY);
    expect(placementIssues(next, buildWorld(next))).toEqual([]);
  });

  it("is quiet for a hero who can get a weapon", () => {
    const armed = structuredClone(tiles);
    armed.weapons.find((w) => w.id === "reed_pen")!.kind = "melee_swing";
    expect(sealedItems(armed, buildWorld(armed))).toEqual([]);
  });
});

describe("a place the fight's rules use lies in the fight (#328)", () => {
  it("names both places of Heart Guard in a version 2 world, as a warning there and an error from version 3, and none in the new build", () => {
    const heart = stored("white-cell");
    const old = buildWorld(atVersion(heart, 2));
    expect(placesOutsideFight(heart, old).map((p) => [p.landmark, p.sends])).toEqual([["vein_mouths", true], ["valve_ring", false]]);
    const severity = (gen: number) => placementIssues(atVersion(heart, gen), old).filter((i) => i.code === "world.fight_place_outside").map((i) => i.severity);
    expect(severity(2)).toEqual(["warn", "warn"]);
    expect(severity(GEN_FIGHT_PLACES)).toEqual(["error", "error"]);
    expect(placesOutsideFight(heart, buildWorld(atVersion(heart, GEN_FIGHT_PLACES)))).toEqual([]);
  });
});

describe("how the version sets the severity", () => {
  it("warns on a stored game and refuses a new one", () => {
    for (const [spec, code] of [[night, "world.item_doubled"], [tiles, "world.item_sealed"]] as const) {
      const world = buildWorld(spec);
      const severity = (s: GameSpec) => new Set(placementIssues(s, world).filter((i) => i.code === code).map((i) => i.severity));
      expect(severity(spec)).toEqual(new Set(["warn"]));
      expect(severity(atVersion(spec, GEN_ONE_COPY))).toEqual(new Set(["error"]));
    }
  });

  it("finds nothing in the fixtures", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) expect(placementIssues(spec, buildWorld(spec)), name).toEqual([]);
  });
});

describe("no payer lies behind its own payment (#307)", () => {
  it("names the step, a warning on a stored game and an error at version 3", () => {
    const post = stored("rooftop-post");
    const lanes = post.regions.find((r) => r.id === "laundry_lanes")!;
    post.regions = post.regions.map((r) => ({ ...r, beats: r.beats.filter((b) => b.ref !== "sail_jacket") }));
    const door = structuredClone(post.objects.find((o) => o.id === "door_market")!);
    post.objects.push({ ...door, id: "door_lanes", region: "laundry_lanes", gate: { kind: "ability", ref: "glide", n: 1 } });
    const beats = post.regions.find((r) => r.id === lanes.id)!.beats;
    beats.splice(beats.findIndex((b) => b.ref === "washline_mailbox"), 0, { beat: "key_door", ref: "door_lanes" });
    const world = buildWorld(post);
    const found = (gen: number) => placementIssues(atVersion(post, gen), world).filter((i) => i.code === "world.payer_behind_payment").map((i) => [i.path, i.severity]);
    expect(found(2)).toEqual([["quests[0].stages[3]", "warn"]]);
    expect(found(3)).toEqual([["quests[0].stages[3]", "error"]]);
    expect(placementIssues(stored("rooftop-post"), buildWorld(stored("rooftop-post"))).filter((i) => i.code === "world.payer_behind_payment")).toEqual([]);
  });
});
