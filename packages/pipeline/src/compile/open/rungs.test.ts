import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildModel, skippedTiers, staticCheck } from "@gen/verify";
import { settleToolTiers } from "./rungs";
import { codeConsistency } from "../../stages/consistency";
import { STORED_FIXES, toolTierFix } from "../../stages/repair";

const ROOT = path.join(__dirname, "../../../../..");
const stored = (rel: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as { spec: unknown }).spec);
/** Last Light Ice, round B (issue #196): the Salvage Pick (tier 2, the Ice Wall's key) is made from driftwood and fibre. */
const iceShelf = () => stored("docs/study/2026-12-14-b/data/ice-shelf/bundle.json");
const vale = () => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
// A warning: a stored game keeps its ladder (its edits rebuild it as it is); compile mends a game being made.
const errors = (s: GameSpec) => new Set(staticCheck(s).issues.map((i) => i.code));
const picks = (s: GameSpec) => s.items.filter((i) => i.kind === "tool" && i.ref === "pick").map((i) => [i.id, i.n]);

describe("every tier of the tool ladder is a step (issue #196)", () => {
  it("the stored ice-shelf game fails open.tool_tier_skipped: its tier 2 pick is made without a tier 1 pick", () => {
    const s = iceShelf();
    expect(skippedTiers(buildModel(s)).map((f) => [f.tool, f.tier, f.below])).toEqual([["salvage_pick", 2, 1]]);
    expect(errors(s).has("open.tool_tier_skipped")).toBe(true);
  });

  it("the settle gives tier 1 its own pick from the recipe written for it; the Salvage Pick costs wreck scrap", () => {
    const s = iceShelf();
    const lines: string[] = [];
    settleToolTiers(s, (m) => lines.push(m));
    expect(picks(s)).toEqual([["salvage_pick", 2], ["iron_pick", 3], ["wood_pick", 1]]);
    const wood = s.items.find((i) => i.id === "wood_pick")!;
    expect(wood).toMatchObject({ name: "Wood Pick", kind: "tool", ref: "pick", n: 1, desc: "Mines Blue Ice and Wreck Scrap." });
    expect(s.recipes!.find((r) => r.id === "r_wood_pick")!.item).toBe("wood_pick");
    expect(s.recipes!.filter((r) => r.item === "salvage_pick").map((r) => r.id)).toEqual(["r_salvage_pick"]);
    expect(lines).toEqual([expect.stringMatching(/^recipe r_wood_pick makes the Wood Pick \(a pick of tier 1\), not the Salvage Pick/)]);
    const after = parseSpec(s);
    expect(skippedTiers(buildModel(after))).toEqual([]);
    expect(errors(after).has("open.tool_tier_skipped")).toBe(false);
  });

  it("a stored game is repaired, not refused: the stored fixes leave no error on the ice-shelf game", () => {
    let s = iceShelf();
    for (const f of STORED_FIXES) s = f.apply(s).spec;
    expect(staticCheck(s).issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(errors(s).has("open.tool_tier_skipped")).toBe(false);
  });

  it("a recipe that makes the rung's mined material from lower ones goes (sticks into stone)", () => {
    const s = vale();
    s.recipes!.push({ id: "r_stone_of_planks", item: "stone", n: 1, inputs: [{ item: "plank", n: 2 }], station: "workbench", known: true });
    const spec = parseSpec(s);
    expect(skippedTiers(buildModel(spec)).map((f) => f.tool)).toContain("stone_pick");
    const r = toolTierFix.apply(spec);
    expect(r.spec.recipes!.some((x) => x.id === "r_stone_of_planks")).toBe(false);
    expect(r.changes).toEqual([expect.stringMatching(/^recipe r_stone_of_planks removed: it made Stone, which a pick of tier 1 mines/)]);
    expect(skippedTiers(buildModel(r.spec))).toEqual([]);
  });

  it("a stone pick of planks alone takes stone, the rung's material", () => {
    const s = vale();
    s.recipes!.find((r) => r.id === "r_stone_pick")!.inputs = [{ item: "plank", n: 3 }];
    const r = toolTierFix.apply(parseSpec(s));
    expect(r.spec.recipes!.find((x) => x.id === "r_stone_pick")!.inputs).toEqual([{ item: "plank", n: 3 }, { item: "stone", n: 2 }]);
    expect(skippedTiers(buildModel(r.spec))).toEqual([]);
    expect(picks(r.spec)).toEqual(picks(vale()));
  });

  it("the reference games are whole: no finding, and the code consistency pass changes nothing of their tools", () => {
    for (const [name, raw] of Object.entries(OPEN_FIXTURES)) {
      const s = parseSpec(raw);
      expect(skippedTiers(buildModel(s)), name).toEqual([]);
      expect(toolTierFix.apply(s).changes, name).toEqual([]);
      expect(codeConsistency(s).changes.filter((c) => /issue #196/.test(c)), name).toEqual([]);
    }
  });
});
