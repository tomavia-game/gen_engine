import { describe, expect, it } from "vitest";
import type { Asset, ResolvedAssets } from "@gen/spec";
import { assetUrl, chooseSlot, slotEntry, slotPool } from "./slots";

const asset = (id: string): Asset => ({
  id, kind: "prop", name: id, tags: [], desc: "", biomes: [], file: `props/${id}.webp`, w: 10, h: 10, frames: {}, tiles: 1,
  facing: "none", hue: 0, hueShare: 0, colors: [], roles: [], source: { model: "", sheet: "", batch: "" },
});

const resolved: ResolvedAssets = {
  base: "https://cdn.example/lib",
  slots: {
    "prop:forest:tall": { asset: "oak", alts: ["pine", "birch"], hue: 20 },
    "enemy:slime": { asset: "slime", url: "https://cdn.example/gen/slime.webp", tint: "#ff0000", scale: 1.5 },
  },
  assets: { oak: asset("oak"), pine: asset("pine"), birch: asset("birch"), slime: asset("slime") },
};

describe("chooseSlot", () => {
  it("returns null for unresolved slots", () => {
    expect(chooseSlot(resolved, "prop:forest:rock", 1, 2)).toBeNull();
  });

  it("picks alternates deterministically by position and uses all of them", () => {
    const seen = new Set<string>();
    for (let x = 0; x < 40; x++) {
      const a = chooseSlot(resolved, "prop:forest:tall", x * 1.7, 3)!;
      const b = chooseSlot(resolved, "prop:forest:tall", x * 1.7, 3)!;
      expect(a.id).toBe(b.id);
      expect(a.hue).toBe(20);
      seen.add(a.id);
    }
    expect([...seen].sort()).toEqual(["birch", "oak", "pine"]);
  });

  it("uses the primary asset when no position is given", () => {
    expect(chooseSlot(resolved, "prop:forest:tall")!.id).toBe("oak");
  });

  it("carries tint, scale and per-game URL", () => {
    const c = chooseSlot(resolved, "enemy:slime")!;
    expect(c.tint).toBe("#ff0000");
    expect(c.scale).toBe(1.5);
    expect(assetUrl(resolved.base, c)).toBe("https://cdn.example/gen/slime.webp");
    expect(assetUrl(resolved.base, chooseSlot(resolved, "prop:forest:tall")!)).toBe("https://cdn.example/lib/props/oak.webp");
  });
});

describe("room pieces (#27)", () => {
  it("a room piece the bundle does not resolve draws its category's slot", () => {
    const resolved = { base: "", assets: {}, slots: { "prop:city:furniture": { asset: "table", alts: ["chair"] }, "prop:city:furniture:clinic": { asset: "bed" } } } as never;
    expect(slotEntry(resolved, "prop:city:furniture:clinic")?.asset).toBe("bed");
    expect(slotEntry(resolved, "prop:city:furniture:home")?.asset).toBe("table");
    expect(slotPool(resolved, "prop:city:furniture:home")).toEqual(["table", "chair"]);
    expect(slotEntry(resolved, "prop:city:light")).toBeUndefined();
    expect(slotEntry(resolved, "npc:a:b:c")).toBeUndefined();
  });
});
