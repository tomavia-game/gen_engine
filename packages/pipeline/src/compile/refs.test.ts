import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { newTables, resolveRef, type Ctx } from "./logic";

describe("a name that is exactly one thing's own is never read as another's", () => {
  it("Hollow Orbit: the step for the boss The Bloom asks for the boss, not for a Bloom Brute", () => {
    const { spec } = JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/data/derelict-nine/repro/specs/base-s1.json", import.meta.url), "utf8"));
    const d = decompile(spec) as unknown as Parameters<typeof compile>[0];
    const out = compile({ ...d, seed: 23758 });
    const main = out.spec.quests.find((q) => q.main)!;
    expect(main.stages.filter((s) => s.objective.type === "defeat").map((s) => s.objective.ref)).toEqual(["root_warden", "the_bloom"]);
    expect(out.repairs.join("\n")).not.toContain("never asked for the final boss");
  });

  it("holds for every pair of kinds, and a loose name still finds the first kind", () => {
    const t = newTables();
    t.enemy.add("bloom_brute", "Bloom Brute");
    t.boss.add("the_bloom", "The Bloom");
    t.region.add("mill_yard", "Mill Yard");
    t.landmark.add("the_mill", "The Mill");
    t.npc.add("gate_keeper", "Gate Keeper");
    t.object.add("the_gate", "The Gate");
    const ctx = { t, view: "side" } as unknown as Ctx;
    expect(resolveRef("enemy_or_boss", "The Bloom", ctx)).toBe("the_bloom");
    expect(resolveRef("region_or_landmark", "the_mill", ctx)).toBe("the_mill");
    expect(resolveRef("npc_or_object", "the gate", ctx)).toBe("the_gate");
    expect(resolveRef("enemy_or_boss", "bloom brutes", ctx)).toBe("bloom_brute");
  });
});
