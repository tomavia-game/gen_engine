/** A currency nothing spends becomes a collectible (round B, Straw Sentinel; round A pumpkin-watch). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { REGIONAL_FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { unspentCurrency } from "@gen/verify/uses";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { UNSPENT_LINE, settleUnspentCurrency } from "./currency";
import { itemEffect } from "../text/templates";

/** Straw Sentinel's shape: a survivor arena whose enemies drop a "currency" no shop or gate spends. */
function strawSentinel(): GameSpec {
  const s = structuredClone(REGIONAL_FIXTURES.top_lanternfox!);
  for (const n of s.npcs) n.shop = [];
  const glim = s.items.find((i) => i.id === "glim")!;
  glim.name = "Harvest Seed";
  glim.desc = "Currency dropped by enemies. Collect them to fill your level bar and pick an upgrade.";
  s.enemies[0]!.drops = [{ item: "glim", chance: 0.3 }];
  return s;
}

const recompile = (spec: GameSpec) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables });
};

describe("a currency nothing spends (Straw Sentinel)", () => {
  it("is found, and compile makes it a collectible with no currency set", () => {
    const spec = strawSentinel();
    expect(unspentCurrency(spec)).toBe("glim");
    expect(itemEffect(spec, "glim")).not.toBe("is money");
    const { spec: out, repairs } = recompile(spec);
    expect(out.progression.currency).toBe("");
    expect(out.items.find((i) => i.id === "glim")!.kind).toBe("collectible");
    expect(repairs.some((r) => r.startsWith(UNSPENT_LINE))).toBe(true);
  });

  it("round A pumpkin-watch: its Moon Seed is the same case", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(unspentCurrency(spec)).toBe("moon_seed");
    const s = structuredClone(spec);
    settleUnspentCurrency(s, () => {});
    expect(s.progression.currency).toBe("");
    expect(s.items.find((i) => i.id === "moon_seed")!.kind).toBe("collectible");
  });

  it("a currency a shop spends, and every open world, are left alone", () => {
    expect(unspentCurrency(REGIONAL_FIXTURES.top_lanternfox!)).toBeNull();
    for (const s of Object.values(REGIONAL_FIXTURES)) expect(unspentCurrency(s)).toBeNull();
    for (const s of Object.values(OPEN_FIXTURES)) expect(unspentCurrency(s)).toBeNull();
    const { spec: out } = recompile(REGIONAL_FIXTURES.top_lanternfox!);
    expect(out.progression.currency).toBe("glim");
  });
});

describe("item text that promises experience (Straw Sentinel, fix 3)", () => {
  it("verify warns; the template step says what the item does and drops the synopsis clause", async () => {
    const { plainTextIssues } = await import("@gen/verify");
    const { enforcePlainText } = await import("../text/templates");
    const spec = strawSentinel();
    spec.meta.synopsis = "You are Hollow Jack, a straw scarecrow. Survive 8 waves of crows in the Pumpkin Patch, moving constantly and collecting Harvest Seeds to level up. Then climb Stag Hill and defeat the Autumn Moon Stag.";
    const codes = plainTextIssues(spec).filter((i) => i.code === "text.xp_promise").map((i) => i.path).sort();
    expect(codes).toEqual(["items[" + spec.items.findIndex((i) => i.id === "glim") + "].desc", "meta.synopsis"].sort());
    settleUnspentCurrency(spec, () => {});
    enforcePlainText(spec);
    expect(spec.items.find((i) => i.id === "glim")!.desc).toBe("The Harvest Seed counts toward your collection. Enemies drop it.");
    expect(spec.meta.synopsis).toBe("You are Hollow Jack, a straw scarecrow. Survive 8 waves of crows in the Pumpkin Patch. Then climb Stag Hill and defeat the Autumn Moon Stag.");
    expect(plainTextIssues(spec).filter((i) => i.code === "text.xp_promise")).toEqual([]);
  });

  it("no fixture promises experience from an item, and none has an unread plain item", async () => {
    const { plainTextIssues, unusedItems } = await import("@gen/verify");
    for (const [name, s] of Object.entries({ ...REGIONAL_FIXTURES, ...OPEN_FIXTURES })) {
      expect(plainTextIssues(s).filter((i) => i.code === "text.xp_promise"), name).toEqual([]);
      expect(unusedItems(s), name).toEqual([]);
    }
  });
});
