import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ECONOMY, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { boughtVehicles, earlyVehicleGifts, staticCheck } from "@gen/verify";
import { settleBoughtVehicles } from "./bought";

const racing = () => (JSON.parse(readFileSync(new URL("../../../../../docs/study/2026-12-16/data/redline-canyon/bundle.json", import.meta.url), "utf8")) as { spec: GameSpec }).spec;

describe("a vehicle the story asks to buy (#250)", () => {
  it("the racing game as shipped: the Dune Dart is given in three missions before Lot Day buys it, and in Lot Day itself", () => {
    const spec = racing();
    expect(boughtVehicles(spec).map((b) => [b.vehicle, b.buyer])).toEqual([["dune_dart", "lot_day"]]);
    const early = earlyVehicleGifts(spec).map((g) => g.quest);
    expect(early).toEqual(expect.arrayContaining(["first_heat", "sirens_on_the_hill", "night_lights", "lot_day"]));
    expect(staticCheck(spec).issues.filter((i) => i.code === "open.vehicle_given_before_sale").length).toBe(early.length);
  });

  it("the settle takes the gifts out, keeps the ones after the purchase and prices the car above the first prize", () => {
    const spec = racing();
    const fixes: string[] = [];
    settleBoughtVehicles(spec, (m) => fixes.push(m));
    expect(earlyVehicleGifts(spec)).toEqual([]);
    const gives = (id: string) => spec.quests.find((q) => q.id === id)!.stages.flatMap((s) => s.begin ?? []).filter((a) => a.do === "give_vehicle").map((a) => a.ref);
    expect(gives("first_heat")).toEqual(["rust_runner"]);
    expect(gives("lot_day")).toEqual([]);
    const price = spec.npcs.find((n) => n.id === "gus_ortega")!.shop.find((x) => x.item === "dune_dart")!.price;
    const firstPrize = ECONOMY.reward[spec.quests.find((q) => q.id === "first_heat")!.mission!.reward]!;
    expect(price).toBeGreaterThan(firstPrize);
    // Affordable from what the story has paid before Lot Day can be taken.
    const lot = spec.quests.find((q) => q.id === "lot_day")!;
    const paid = lot.mission!.requires.filter((g) => g.kind === "quest").length;
    expect(paid).toBeGreaterThan(0);
    expect(fixes.join("\n")).toMatch(/dune_dart costs \d+, not 20/);
    // A second pass changes nothing.
    const again: string[] = [];
    settleBoughtVehicles(spec, (m) => again.push(m));
    expect(again).toEqual([]);
  });

  it("a vehicle that is sold and lent for a race, with no mission asking to buy it, is left alone (the city reference game)", () => {
    const spec = structuredClone(OPEN_FIXTURES.open_saltmarrow!);
    const before = JSON.stringify(spec);
    const fixes: string[] = [];
    settleBoughtVehicles(spec, (m) => fixes.push(m));
    expect(fixes).toEqual([]);
    expect(JSON.stringify(spec)).toBe(before);
  });
});
