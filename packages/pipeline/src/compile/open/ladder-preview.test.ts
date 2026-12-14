import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";

/**
 * Issue #45 through seams that predate its fix (`compile`, `decompile`, `staticCheck`), so this file alone runs on
 * the round's base commit f6758bc6 and fails there (docs/study/ROOT-CAUSES.md, #45). The pipeline compiles the
 * skeleton and crafting once before the fill (`preview` in run.ts, the same `compile` call). On the base that
 * compile left an unclimbable tool ladder as written, the solver found no win, and the job paid for the fill and
 * about ten minutes of playtest before the repair ladder acted. Now the preview compile lines the rungs up, so the
 * spec the fill is written on is winnable, with every tool tier kept.
 */
type Crafting = { recipes: { item: string; inputs: { item: string; n: number }[] }[] };

/** The vale's ladder written as the ice-shelf models wrote theirs: each pick made from what only that pick reaches. */
function misaligned(): Authoring {
  const spec = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
  const d = decompile(spec);
  const a: Authoring = { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
  const c = a.open!.crafting as unknown as Crafting;
  const recipe = (item: string) => c.recipes.find((r) => r.item === item)!;
  recipe("stone_pick").inputs = [{ item: "iron_ingot", n: 2 }, { item: "plank", n: 2 }];
  recipe("iron_pick").inputs = [{ item: "sunstone", n: 2 }, { item: "iron_ingot", n: 2 }, { item: "plank", n: 2 }];
  return a;
}

describe("the preview compile mends an unclimbable tool ladder before the fill (#45, base seam)", () => {
  it("the skeleton-and-crafting compile of a misaligned ladder is winnable, and no rock or ore is flattened to bare hands", () => {
    const { spec } = compile(misaligned());
    const dead = staticCheck(spec).issues.filter((i) => i.severity === "error" && ["win.unreachable", "progress.circular", "progress.region_unreachable", "quest.stage_unreachable"].includes(i.code));
    expect(dead.map((i) => `${i.code}: ${i.message}`)).toEqual([]);
    for (const b of (spec.blocks ?? []).filter((x) => x.kind === "rock" || x.kind === "ore")) expect(b.tier, b.id).toBeGreaterThan(0);
  });
});
