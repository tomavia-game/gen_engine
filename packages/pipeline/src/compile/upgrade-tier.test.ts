/** A percent upgrade's amount of 1 to 5 is a tier (round C, c-pf-07: Gold Foil Fold gave 1% max health). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { UPGRADE_TIER_PCT, parseSpec, type GameSpec } from "@gen/spec";
import { compile, upgradePercent } from "./compile";
import { decompile } from "./decompile";

const foxFold = (): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-16/data/paper-fox/bundle.json"), "utf8")) as { spec: unknown }).spec);

describe("upgrade amounts written as tiers", () => {
  it("Fox Fold's Gold Foil Fold (max_hp 1) compiles to the tier's percent; real percents stay", () => {
    const spec = foxFold();
    const d = decompile(spec);
    const out = compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
    const amount = (id: string) => out.upgrades.find((u) => u.id === id)!.amount;
    expect(amount("fold_gold_foil")).toBe(UPGRADE_TIER_PCT[1]);
    expect(amount("fold_heavy_card")).toBe(15); // damage 15: a percent as written
    expect(amount("fold_sticky_glue")).toBe(3); // lifesteal 3%: a real step, left alone
    expect(amount("fold_twin_darts")).toBe(1); // projectile_count: flat
  });

  it("the table: 1..5 on a tier stat, 6..100 and other stats unchanged", () => {
    expect([1, 2, 3, 4, 5].map((n) => upgradePercent("max_hp", n))).toEqual([5, 10, 15, 20, 25]);
    expect(upgradePercent("max_hp", 6)).toBe(6);
    expect(upgradePercent("damage", 20)).toBe(20);
    expect(upgradePercent("crit", 3)).toBe(3);
  });
});
