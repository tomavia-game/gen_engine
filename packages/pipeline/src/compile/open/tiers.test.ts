import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { alignToolLadder, neededTools, toolLadder } from "./tiers";

const vale = (): GameSpec => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
const fromFixture = (spec: GameSpec): Authoring => {
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};
type Crafting = { recipes: { item: string; inputs: { item: string; n: number }[] }[] };
function misaligned(): Authoring {
  const a = fromFixture(vale());
  const c = a.open!.crafting as unknown as Crafting;
  const recipe = (item: string) => c.recipes.find((r) => r.item === item)!;
  recipe("stone_pick").inputs = [{ item: "iron_ingot", n: 2 }, { item: "plank", n: 2 }];
  recipe("iron_pick").inputs = [{ item: "sunstone", n: 2 }, { item: "iron_ingot", n: 2 }, { item: "plank", n: 2 }];
  return a;
}
const tiers = (s: GameSpec) => Object.fromEntries((s.blocks ?? []).filter((b) => ["rock", "ore"].includes(b.kind)).map((b) => [b.id, b.tier]));
const dead = (s: GameSpec) => staticCheck(s).issues.filter((i) => i.severity === "error" && ["win.unreachable", "progress.circular", "progress.region_unreachable", "quest.stage_unreachable"].includes(i.code));

describe("the survival tool ladder lines up tier by tier (issue #34)", () => {
  it("the reference ladder is whole: nothing to mend", () => {
    const s = vale();
    const need = neededTools(s);
    expect(toolLadder(s).gaps.filter((g) => need.has(g.tool.id))).toEqual([]);
    expect(alignToolLadder(s)).toEqual([]);
  });

  it("a misaligned ladder compiles into a winnable game that keeps every tool tier above 0", () => {
    const { spec, repairs } = compile(misaligned());
    expect(dead(spec)).toEqual([]);
    const t = tiers(spec);
    expect(t).toMatchObject({ stone_rock: 1, coal_rock: 1, iron_rock: 1, sunstone_rock: 2 });
    for (const [id, tier] of Object.entries(t)) expect(tier, id).toBeGreaterThan(0);
    expect(spec.items.filter((i) => i.kind === "tool" && i.ref === "pick").map((i) => [i.id, i.n])).toEqual([["wood_pick", 1], ["stone_pick", 2], ["iron_pick", 3]]);
    expect(spec.blocks!.find((b) => b.id === "iron_rock")!.regions).toContain("stonebarrow");
    expect(repairs).toContainEqual(expect.stringMatching(/^block iron_rock also grows in stonebarrow/));
    expect(repairs).toContainEqual(expect.stringMatching(/^block iron_rock is mined by hand|^block iron_rock is mined one tier lower \(tier 2 -> 1\)/));
    expect(repairs).toContainEqual(expect.stringMatching(/^block sunstone_rock is mined one tier lower \(tier 3 -> 2\)/));
    expect(repairs.filter((r) => /is mined by hand/.test(r))).toEqual([]);
  });
});
