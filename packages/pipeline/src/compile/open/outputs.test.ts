/**
 * Issue #279 (Last Ferry Out): a recipe written for a tool made another item, so the first story stage gathered from
 * blocks no tool the player could make would mine. The published game holds only the compiled spec, and decompiling
 * it cannot recover what the model wrote, so these tests use a reduced authoring of the same shape on the survival
 * reference game: no tier 1 pick in the item list, a recipe `r_wood_pick` whose output names an item that does not
 * exist (or, as the stored game reads after decompile, a plain material), a Rock needing a pick of tier 1, and a
 * first story stage that gathers the Rock's stone. The tier 2 Stone Pick is made of stone: without a tier 1 pick the
 * stage is a circle a person cannot enter.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan, unmineableStages } from "@gen/verify";
import { playMission } from "@gen/verify/dynamic/open/playtest";
import { compile, type Authoring } from "../compile";
import { decompile } from "../decompile";
import { IdTable } from "../ids";
import { settleStageTools } from "./rungs";
import { sameThing, toolClassOf } from "./outputs";

const QUEST = "q1_first_light";

type Rec = Record<string, unknown>;
function authored(output: string): Authoring {
  const spec = OPEN_FIXTURES.open_sundered_vale!;
  const d = decompile(spec);
  const a: Authoring = { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
  const sk = a.skeleton as unknown as { items: Rec[] };
  sk.items = sk.items.filter((i) => i.id !== "wood_pick");
  const tabs = a.tables as unknown as { items?: Rec[] };
  if (tabs.items) tabs.items = tabs.items.filter((i) => i.id !== "wood_pick");
  const crafting = a.open!.crafting as unknown as { recipes: Rec[] };
  crafting.recipes.find((r) => r.id === "r_wood_pick")!.item = output;
  // The first story mission: chop, make planks, set down the workbench, then gather stone from Rocks (pick 1).
  const missions = (a.open!.missions as unknown as { missions: { id: string; stages: Rec[] }[] }).missions;
  const q1 = missions.find((m) => m.id === QUEST)!;
  const i = q1.stages.findIndex((st) => st.ref === "wood_pick");
  q1.stages[i] = { ...q1.stages[i], text: "Gather 3 Stone from Rocks", type: "gather", ref: "stone", n: 3 };
  q1.stages.splice(i + 1);
  return a;
}

const play = (s: GameSpec) => {
  const spec = parseSpec(s);
  const start = missionPlan(spec).missions.find((m) => m.quest === QUEST)!;
  return playMission(spec, buildWorld(spec, 1), 1, start).run;
};

describe("a recipe makes what its words name (#279)", () => {
  it("a wood pick recipe whose output names no item: the old nearest-name output was another item; now it makes a tier 1 pick and the stage is won", () => {
    const { spec, repairs } = compile(authored("wood_pick"));
    // Before: the output fell back to the nearest item by name, never a pick of tier 1.
    const old = new IdTable("item");
    for (const it of spec.items.filter((x) => x.id !== "wood_pick")) old.add(it.id, it.name);
    const was = old.resolve("wood_pick");
    // ("wood_pick" was nearest the Wood Axe: the recipe made a second axe and no pick of tier 1 existed.)
    expect(was).toBe("wood_axe");

    const pick = spec.items.find((i) => i.id === "wood_pick")!;
    expect(pick).toMatchObject({ kind: "tool", ref: "pick", n: 1 });
    expect(pick.desc).toMatch(/^Mines .*Rock/);
    expect(spec.recipes!.find((r) => r.id === "r_wood_pick")!.item).toBe("wood_pick");
    expect(repairs.join("\n")).toMatch(/recipe r_wood_pick: made "wood_pick", which the game does not have; it makes the Wood Pick now \(a pick of tier 1/);
    // The Rock keeps its tier: the pick is the way in, not bare hands.
    expect(spec.blocks!.find((b) => b.id === "stone_rock")!.tier).toBe(1);
    expect(unmineableStages(spec)).toEqual([]);
    expect(play(spec).outcome).toBe("done");
  }, 300_000);

  it("a wood pick recipe written to make a plain material (the stored game read back) makes the pick", () => {
    const { spec, repairs } = compile(authored("stone"));
    const r = spec.recipes!.find((x) => x.id === "r_wood_pick")!;
    expect(spec.items.find((i) => i.id === r.item)).toMatchObject({ kind: "tool", ref: "pick", n: 1 });
    expect(spec.recipes!.some((x) => x.item === "stone")).toBe(false);
    expect(repairs.join("\n")).toMatch(/recipe r_wood_pick: written for the Wood Pick but made stone/);
    expect(unmineableStages(spec)).toEqual([]);
  });

  it("an output that names nothing the game has and no tool is dropped, never a near-named item", () => {
    const { spec, repairs } = compile(authored("wood_pick"));
    const a = authored("wood_pick");
    (a.open!.crafting as unknown as { recipes: Rec[] }).recipes.push({ id: "r_roast_gull", item: "roast_gull", n: 1, inputs: [{ item: "oak_log", n: 1 }], station: "", known: true });
    const out = compile(a);
    expect(out.spec.recipes!.some((r) => r.id === "r_roast_gull")).toBe(false);
    expect(out.repairs.join("\n")).toMatch(/recipe r_roast_gull: its output "roast_gull" is nothing the game has; dropped/);
    expect(spec.recipes!.length).toBe(out.spec.recipes!.length);
    expect(repairs.some((m) => m.includes("roast_gull"))).toBe(false);
  });

  it("two recipes making the same item from the same inputs are one", () => {
    const a = authored("wood_pick");
    const rs = (a.open!.crafting as unknown as { recipes: Rec[] }).recipes;
    rs.push({ ...rs.find((r) => r.id === "r_planks")!, id: "r_planks_again" });
    const { spec, repairs } = compile(a);
    expect(spec.recipes!.filter((r) => r.item === "plank").map((r) => r.id)).toEqual(["r_planks"]);
    expect(repairs.join("\n")).toMatch(/recipe r_planks_again: made plank from what recipe r_planks does; dropped/);
  });

  it("names: a tool word is the head word; the same thing in other words; a different head is a different thing", () => {
    const classes = new Map([["pick", 1], ["axe", 1]]);
    expect(toolClassOf("wood pick", classes)).toBe("pick");
    expect(toolClassOf("r_wood_pick", classes)).toBe("pick");
    expect(toolClassOf("Stone Hatchet", classes)).toBe("axe");
    expect(toolClassOf("pick_head", classes)).toBe("");
    expect(toolClassOf("wood_shovel", classes)).toBe("");
    expect(sameThing("Wooden Planks", "Plank")).toBe(true);
    expect(sameThing("plank_barricade", "Plank")).toBe(false);
    expect(sameThing("roast_gull", "Roast Rat")).toBe(false);
    expect(sameThing("Wood Pick", "Stone Pick")).toBe(false);
  });
});

describe("a story stage gathers from a block no tool reaches by then (#279)", () => {
  it("with every pick made of the rock's own stone, the rock is mined by hand, with a fix line", () => {
    const s = structuredClone(compile(authored("wood_pick")).spec);
    s.recipes = s.recipes!.filter((r) => r.item !== "wood_pick");
    s.items = s.items.filter((i) => i.id !== "wood_pick");
    expect(unmineableStages(s)[0]).toEqual(expect.objectContaining({ quest: QUEST, item: "stone", tool: "pick", tier: 1, best: 0 }));
    const fixes: string[] = [];
    settleStageTools(s, (m) => fixes.push(m));
    expect(s.blocks!.find((b) => b.id === "stone_rock")!.tier).toBe(0);
    expect(fixes.join("\n")).toMatch(/block stone_rock is mined by hand \(tier 1 -> 0\): stage \d+ of q1_first_light gathers stone from it, and no pick can be made by then/);
    expect(unmineableStages(s)).toEqual([]);
  });

  it("the reference games compile with no such stage and no tool minted", () => {
    for (const f of Object.values(OPEN_FIXTURES)) {
      const spec = parseSpec(f);
      expect(unmineableStages(spec)).toEqual([]);
    }
  });
});
