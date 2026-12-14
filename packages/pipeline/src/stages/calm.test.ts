/** #127: a regional game that promises no fighting places no enemy (Pearls in the Snow's Bell Hound). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { peaceFix } from "./promises";

const pearls = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url), "utf8")).spec);

describe("no fighting means no enemy (#127)", () => {
  it("the stored game is reported: the Bell Hound and the others can hurt the unarmed inspector", () => {
    const issues = staticCheck(pearls()).issues.filter((i) => i.code === "peace.enemy_hurts");
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.some((i) => /Bell Hound/.test(i.message))).toBe(true);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  it("the peace repair takes every enemy out; the built world spawns none, and nothing dangles", () => {
    const { spec, changes } = peaceFix(false).apply(pearls());
    expect(changes.some((c) => /frozen_garden: no fighting promised/.test(c))).toBe(true);
    expect(spec.regions.every((r) => r.enemies.length === 0)).toBe(true);
    const report = staticCheck(spec);
    expect(report.issues.filter((i) => i.code === "peace.enemy_hurts")).toEqual([]);
    expect(report.issues.filter((i) => i.code.startsWith("ref.") && i.severity === "error" && !i.fixed)).toEqual([]);
    const world = buildWorld(spec, spec.meta.seed);
    const hostile = Object.values(world.areas).flatMap((a) => a.spawns.filter((s) => s.kind === "enemy" || s.kind === "boss"));
    expect(hostile).toEqual([]);
  });
});
