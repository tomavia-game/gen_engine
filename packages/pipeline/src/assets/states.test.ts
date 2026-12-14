import { DRAWN_FX } from "@gen/spec";
import { describe, expect, it } from "vitest";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { artBranchManifest, legacyManifest, stateArtManifest } from "../testing/stateArt";
import { resolveAssetsOffline } from "./offline";
import { FX_ROLES, fxPool, isDirectionalWreck, resolveStateSlots } from "./states";

describe("state-visual slots", () => {
  it("changes nothing for a library without state art: every fixture resolves exactly as before", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) {
      const before = resolveAssetsOffline(spec, legacyManifest, "");
      const slots = structuredClone(before.slots);
      expect(resolveStateSlots(spec, legacyManifest, slots), name).toEqual([]);
      expect(slots, name).toEqual(before.slots);
    }
  });

  it("has roles for every effect name and finds nothing in the older effect art", () => {
    for (const name of Object.keys(FX_ROLES) as (keyof typeof FX_ROLES)[]) expect(fxPool(legacyManifest, name), name).toEqual([]);
    expect(legacyManifest.assets.filter(isDirectionalWreck)).toEqual([]);
  });

  it("resolves effects and directional class wrecks from new art, replacing a legacy single view only by a directional one", () => {
    const city = OPEN_FIXTURES.open_saltmarrow!;
    const base = resolveAssetsOffline(city, stateArtManifest, "");
    const slots = structuredClone(base.slots);
    const set = resolveStateSlots(city, stateArtManifest, slots);
    expect(slots["fx:explosion"]).toEqual({ asset: "fx_explosion_seq" });
    // Both open-world renderers draw painted fire and smoke (DRAWN_FX.open): the loop and the puff get their slots.
    expect(slots["fx:smoke"]).toEqual({ asset: "fx_smoke_seq" });
    expect(slots["fx:fire"]).toEqual({ asset: "fx_fire_loop" });
    expect(slots["vehicle:_wreck_car"]).toEqual({ asset: "veh_wreck_car_dirs" });
    // No directional heavy wreck: the legacy one stays as open.ts resolved it.
    if (base.slots["vehicle:_wreck_heavy"]) expect(slots["vehicle:_wreck_heavy"]).toEqual(base.slots["vehicle:_wreck_heavy"]);
    expect(set).toContain("vehicle:_wreck_car");
    // The fire loop, not the explosion that also carries "fire", is what the pool gives.
    expect(fxPool(stateArtManifest, "fire")[0]?.id).toBe("fx_fire_loop");
    expect(slots["fx:scorch"]).toEqual({ asset: "fx_scorch" });
    // Art the fake library lacks is not invented.
    expect(slots["fx:debris_metal"]).toBeUndefined();
    // Only effects some reachable state needs: a city with no breakables needs no wood debris.
    for (const k of set) expect(k.startsWith("fx:") || k.startsWith("vehicle:_wreck_")).toBe(true);
  });

  it("adds a class the legacy art never had (boat) only when the game has that class", () => {
    const city = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const slots: Record<string, { asset: string }> = {};
    resolveStateSlots(city, stateArtManifest, slots);
    expect(!!slots["vehicle:_wreck_boat"]).toBe((city.vehicles ?? []).some((v) => v.kind === "boat"));
    city.vehicles = [...(city.vehicles ?? []), { ...city.vehicles![0]!, id: "skiff", kind: "boat" }];
    const s2: Record<string, { asset: string }> = {};
    resolveStateSlots(city, stateArtManifest, s2);
    expect(s2["vehicle:_wreck_boat"]).toEqual({ asset: "veh_wreck_boat_dirs" });
  });

  const art = artBranchManifest();
  it.skipIf(!art)("with stream I's state art: every class wreck is directional and every effect is the brief's asset", () => {
    const city = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    // One vehicle of every kind with a wreck class, so all six classes are reached.
    const v0 = city.vehicles![0]!;
    city.vehicles = (["car", "heavy", "bike", "boat", "cart", "hover"] as const).map((kind) => ({ ...v0, id: `test_${kind}`, kind }));
    city.objects = [...city.objects, { id: "crate_x", type: "breakable", name: "", region: city.regions[0]!.id, at: "", item: "", flag: "", text: "", hidden: false }];
    const slots = structuredClone(resolveAssetsOffline(city, art!, "").slots);
    resolveStateSlots(city, art!, slots);
    const got = (k: string) => slots[k]?.asset;
    expect([got("vehicle:_wreck_car"), got("vehicle:_wreck_heavy"), got("vehicle:_wreck_bike"), got("vehicle:_wreck_boat"), got("vehicle:_wreck_cart"), got("vehicle:_wreck_hover")])
      .toEqual(["veh_wreck_car_dirs", "veh_wreck_truck_dirs", "veh_wreck_bike_dirs", "veh_wreck_boat_dirs", "veh_wreck_cart_dirs", "veh_wreck_hover_dirs"]);
    // Only the effects the open-world renderers draw from art get a slot (DRAWN_FX.open); the pools hold the brief's assets for the rest.
    expect([got("fx:explosion"), got("fx:fire"), got("fx:smoke"), got("fx:debris_metal"), got("fx:scorch")]).toEqual(["fx_explosion_seq", "fx_fire_loop", "fx_smoke_seq", "fx_debris_metal", "fx_scorch"]);
    expect(Object.keys(slots).filter((k) => k.startsWith("fx:")).sort()).toEqual(DRAWN_FX.open.map((f) => `fx:${f}`).sort());
    expect([fxPool(art!, "fire")[0]?.id, fxPool(art!, "smoke")[0]?.id, fxPool(art!, "debris_wood")[0]?.id, fxPool(art!, "water_blast")[0]?.id])
      .toEqual(["fx_fire_loop", "fx_smoke_seq", "fx_debris_wood", "fx_water_blast"]);
  });
});
