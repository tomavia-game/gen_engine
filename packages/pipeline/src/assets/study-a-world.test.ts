/**
 * The world side of the art issues found by the playthrough study of 2026-12-14 (round A), checked on the
 * study's own games (`docs/study/2026-12-14/data/<slug>/bundle.json`) resolved offline against today's
 * library: projectiles and held art that follow the weapon (#88), objects drawn as what they are called
 * (#60), tile sets that follow what the place is (#59), and an era for period cities (#89). Each case
 * names the issue and the finding; every one of them failed on the resolver as it was before the fix.
 * Properties are asserted rather than ids, unless one asset is plainly the answer.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpec, type Asset, type AssetManifest, type GameSpec } from "@gen/spec";
import { REGIONAL_FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { allNeeds, rank, resolveNeeds } from "./offline";
import { eraOf, presentDay } from "./setting";
import { entitySlots, themeArtBiome } from "./slots";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const manifest = JSON.parse(readFileSync(path.join(root, "library/manifest.json"), "utf8")) as AssetManifest;
const study = (slug: string): GameSpec => parseSpec(JSON.parse(readFileSync(path.join(root, "docs/study/2026-12-14/data", slug, "bundle.json"), "utf8")).spec);

/** Resolve a game and look up the asset of a slot. */
function resolved(spec: GameSpec, m: AssetManifest = manifest) {
  const byId = new Map(m.assets.map((a) => [a.id, a]));
  const { needs } = allNeeds(spec);
  const picks = resolveNeeds(m, needs);
  const asset = (key: string): Asset => {
    const id = picks.get(key)?.slot.asset;
    expect(id, `${key} resolves`).toBeTruthy();
    return byId.get(id!)!;
  };
  return { needs, asset, keys: [...picks.keys()] };
}

const words = (a: Asset) => [a.name.toLowerCase(), ...a.tags].join(" ");
/** A firearm's shot: gun art, or by its own name a bullet (the storybook shots all carry the tag "bullet"). */
const isGunShot = (a: Asset) => a.roles.includes("gun") || /\b(bullet|pellet)\b/.test(a.name.toLowerCase());

describe("#88: projectiles and held art follow the weapon, not the shooter", () => {
  const fog = resolved(study("cannery-row"));
  const clock = resolved(study("clockwork-mouse"));
  const rain = resolved(study("ringside-couriers"));

  it("Fog and Rye: the revolver, the gunman, the detective and Krall's machine gun fire bullets (cannery-row-07)", () => {
    // Before: a wooden arrow, a black bomb, candy and a laser bolt.
    for (const key of ["proj:revolver", "proj:krall_gunman", "proj:detective", "proj:victor_krall", "proj:drum_machine_gun"]) {
      expect(isGunShot(fog.asset(key)), `${key} = ${fog.asset(key).id}`).toBe(true);
    }
    expect(fog.asset("proj:revolver").id).not.toBe("prj_wooden_arrow");
    // The detective's sawn-off shotgun fires a spread of pellets.
    expect(fog.asset("proj:detective").roles).toContain("shotgun");
  });

  it("Fog and Rye: the fire bottle flies as a burning bottle and is held as its icon (cannery-row-07)", () => {
    // Before: a rocket in flight and a fire staff in the hand.
    const shot = fog.asset("proj:fire_bottle");
    expect(shot.id).not.toBe("prj_rocket");
    expect(words(shot)).toMatch(/\b(flask|bottle)\b/);
    expect(fog.asset("weapon:fire_bottle").kind).toBe("item");
  });

  it("a projectile need is searched by what flies, never by the shooter's look", () => {
    const gunman = fog.needs.find((n) => n.key === "proj:krall_gunman")!;
    expect(gunman.text).not.toMatch(/pinstripe|fedora|armband/);
    const turret = clock.needs.find((n) => n.key === "proj:cuckoo_turret")!;
    expect(turret.text).not.toMatch(/cuckoo|wooden|beak/);
  });

  it("Tick Tock Climb: the cog toss throws the gear shot and holds a cog, not a pistol or a cannon (clockwork-mouse-10)", () => {
    // Before: `prj_shuriken` in flight, `wpn_cannon_arm` in the hand.
    expect(clock.asset("proj:cog_toss").id).toBe("prj_gear_shot");
    const held = clock.asset("weapon:cog_toss");
    expect(words(held)).toMatch(/\b(gear|cog)\b/);
    expect(held.roles).not.toContain("gun");
    // The cuckoo turret (no element, nothing in its look that flies) no longer fires a wooden arrow; the brass owl not a bullet.
    expect(clock.asset("proj:cuckoo_turret").id).not.toBe("prj_wooden_arrow");
    expect(isGunShot(clock.asset("proj:brass_owl"))).toBe(false);
  });

  it("Rain Courier: the static grenade is not held as a ray gun (ringside-couriers-17)", () => {
    const held = rain.asset("weapon:static_grenade");
    expect(held.id).not.toBe("wpn_blaster");
    expect(held.roles).not.toContain("gun");
    expect(held.roles.includes("ranged") && held.kind === "weapon" && !held.roles.includes("thrown")).toBe(false);
  });

  it("a gun fires bullets in a regional game too, not only in open worlds", () => {
    const spec = structuredClone(study("hotel-heron"));
    spec.weapons = [{ ...spec.weapons[0]!, id: "service_revolver", name: "Service Revolver", kind: "ranged_shot", element: "none", look: { tags: "old wooden-gripped revolver" } }];
    spec.player = { ...spec.player, weapons: ["service_revolver"] } as GameSpec["player"];
    const need = entitySlots(spec).find((n) => n.key === "proj:service_revolver")!;
    expect(need.text).not.toMatch(/wooden/);
    expect(isGunShot(rank(manifest, need, 1)[0]!.asset)).toBe(true);
  });
});

describe("#60: an object is drawn as what it is called when the renderers can draw that", () => {
  it("Straw Sentinel: the lantern pumpkins are pumpkins, not stone obelisks (pumpkin-watch-04)", () => {
    const { asset } = resolved(study("pumpkin-watch"));
    for (const k of ["object:lantern_pumpkin_west", "object:lantern_pumpkin_east", "object:lantern_pumpkin_north"]) {
      const a = asset(k);
      expect(a.id).not.toMatch(/^obj_pylon/);
      expect(words(a)).toMatch(/pumpkin/);
      // A pylon is lit until it breaks: one standing picture is all it needs.
      expect(a.frames.idle![0]!.py).toBeGreaterThanOrEqual(a.frames.idle![0]!.h * 0.9);
    }
    expect(words(asset("object:barn_apple_crate"))).toMatch(/apple/);
  });

  it("The Drowned Archive: the heavy bookcase is never a squashed tall shelf (drowned-archive-07)", () => {
    // The library's bookcases are a 5-tile building and a tall narrow shelf; a push block is stretched to its square
    // collider, so the role art stays until a square bookcase exists (shopping list).
    const a = resolved(study("drowned-archive")).asset("object:first_bookcase");
    const f = a.frames.idle![0]!;
    expect(a.roles.includes("push_block") || (/bookcase|bookshelf/.test(words(a)) && f.w / f.h > 0.65)).toBe(true);
  });

  it("objects whose state is the mechanic keep the art that shows the state", () => {
    for (const slug of ["hotel-heron", "drowned-archive", "clockwork-mouse", "sky-shepherd", "pumpkin-watch"]) {
      const spec = study(slug);
      const { asset } = resolved(spec);
      for (const o of spec.objects) {
        if (!o.look || !["chest", "door", "switch", "pressure_plate", "checkpoint", "torch", "laser_gate"].includes(o.type)) continue;
        const frames = Object.keys(asset(`object:${o.id}`).frames);
        expect(frames.some((f) => f !== "idle"), `${slug} ${o.id}`).toBe(true);
      }
    }
  });
});

describe("#59: the tile set follows what the place is", () => {
  it("Tick Tock Climb: the inside of a clock draws the factory set, not a castle under a sky (clockwork-mouse-09)", () => {
    const spec = study("clockwork-mouse");
    expect(themeArtBiome(spec, "castle")).toBe("factory");
    const { asset, keys } = resolved(spec);
    for (const k of keys.filter((x) => /^(backdrop|terrain|cap|prop):castle\b/.test(x))) expect(asset(k).biomes, k).toContain("factory");
    for (const k of ["landmark:chime_bells", "landmark:owl_perch"]) expect(asset(k).id, k).not.toBe("prop_castle_battlement_wall");
  });

  it("Pearls in the Snow: the hotel is an indoor set, its cellar's objects are wood, nothing is a mechanic's picture (hotel-heron-12)", () => {
    const spec = study("hotel-heron");
    expect(themeArtBiome(spec, "castle")).toBe("library");
    const { asset, keys } = resolved(spec);
    expect(asset("backdrop:castle:far").biomes).toContain("library");
    for (const k of ["landmark:front_desk", "landmark:empty_safe", "landmark:lobby_fireplace"]) expect(asset(k).id, k).not.toBe("prop_castle_battlement_wall");
    for (const k of keys.filter((x) => x.startsWith("prop:castle:"))) expect(["prop_castle_cannon", "prop_castle_dropped_helmet", "prop_castle_battlement_wall"], k).not.toContain(asset(k).id);
    // The cake shelf was a bone pressure plate; the cellar's chest, stairs and plate were bone.
    for (const k of keys.filter((x) => x.startsWith("landmark:") || x.startsWith("prop:"))) expect(asset(k).roles, k).not.toContain("object");
    for (const k of keys.filter((x) => /^objtype:\w+:dungeon$/.test(x))) expect(asset(k).roles, k).not.toContain("crypt");
    for (const k of ["object:frozen_pearls", "object:dining_portal"]) expect(asset(k).roles, k).not.toContain("crypt");
  });

  it("Woolwind: the village's fields and woods have village roofs and paving, not the city's (sky-shepherd-16)", () => {
    const { asset, keys } = resolved(study("sky-shepherd"));
    for (const k of keys.filter((x) => x.startsWith("terrain:"))) expect(asset(k).biomes.filter((b) => ["city", "downtown"].includes(b)), `${k} = ${asset(k).id}`).toEqual([]);
    for (const k of keys.filter((x) => x.startsWith("poi:"))) expect(asset(k).roles, k).not.toContain("modern");
  });

  it("the rules stay silent where the words do not say it", () => {
    for (const spec of [...Object.values(REGIONAL_FIXTURES), ...Object.values(OPEN_FIXTURES)] as GameSpec[]) {
      for (const b of ["castle", "dungeon", "temple", "library", "ruins", "crypt"]) expect(themeArtBiome(spec, b), `${spec.meta.title} ${b}`).toBeUndefined();
    }
    // A castle that is a castle stays one; a clock tower in a city's name does not turn a town into a factory.
    const keep = structuredClone(Object.values(REGIONAL_FIXTURES)[0] as GameSpec);
    keep.meta = { ...keep.meta, title: "The Knight's Keep", tagline: "Storm the keep and free the king." };
    expect(themeArtBiome(keep, "castle")).toBeUndefined();
    keep.meta = { ...keep.meta, title: "Clock Tower Square" };
    expect(themeArtBiome(keep, "city")).toBeUndefined();
  });
});

describe("#89: a period city avoids plainly present-day art", () => {
  it("reads the era from the game's words, and only a period's", () => {
    expect(eraOf(study("cannery-row"))).toBe("period");
    for (const slug of ["ringside-couriers", "sky-shepherd", "hotel-heron", "clockwork-mouse"]) expect(eraOf(study(slug)), slug).toBeUndefined();
    for (const spec of [...Object.values(REGIONAL_FIXTURES), ...Object.values(OPEN_FIXTURES)] as GameSpec[]) expect(eraOf(spec), spec.meta.title).toBeUndefined();
  });

  it("Fog and Rye: no vending machine for a street light, no hatchback for a 1930s coupe (cannery-row-08)", () => {
    const { asset } = resolved(study("cannery-row"));
    expect(presentDay(asset("prop:downtown:light")), asset("prop:downtown:light").id).toBe(false);
    expect(asset("vehicle:rattler_coupe").id).not.toBe("veh_hatchback");
    expect(presentDay(asset("vehicle:rattler_coupe"))).toBe(false);
  });

  it("art the lead tags `period` wins in a period game and nowhere else", () => {
    const base = manifest.assets.find((a) => a.id === "veh_box_truck")!;
    const period: Asset = { ...base, id: "veh_test_period_truck", name: "Period Flatbed Truck", roles: ["heavy", "vehicle", "period"], tags: ["flatbed", "truck", "vehicle", "heavy", "period"] };
    const m: AssetManifest = { ...manifest, assets: [...manifest.assets, period] };
    expect(resolved(study("cannery-row"), m).asset("vehicle:beer_truck").id).toBe("veh_test_period_truck");
    const rain = resolved(study("ringside-couriers"), m);
    for (const k of rain.keys.filter((x) => x.startsWith("vehicle:"))) expect(rain.asset(k).id).not.toBe("veh_test_period_truck");
  });
});
