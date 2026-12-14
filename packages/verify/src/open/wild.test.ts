/** V1 static checks: creature refs, steeds, seeds, tame food, hunger food; the solver sees animals, fish and crops as sources. */
import { describe, expect, it } from "vitest";
import { Quest, Recipe, type GameSpec, type Issue } from "@gen/spec";
import { addWild } from "@gen/sim/open/wild/test-helpers";
import { staticCheck } from "../static";
import { describeIssues } from "../testkit";
import { openFixture } from "./testkit";

const wild = (mut?: (s: GameSpec) => void): GameSpec => {
  const s = openFixture("open_sundered_vale");
  addWild(s);
  mut?.(s);
  return s;
};

const codes = (issues: Issue[], prefix = "wild.") => issues.filter((i) => i.code.startsWith(prefix));
const creature = (s: GameSpec, id: string) => s.creatures!.find((c) => c.id === id)!;

describe("wild static checks", () => {
  it("the survival fixture ships every V1 field with no errors and no wild findings", () => {
    const { issues } = staticCheck(openFixture("open_sundered_vale"));
    expect(issues.filter((i) => i.severity === "error"), describeIssues(issues)).toEqual([]);
    expect(codes(issues), describeIssues(issues)).toEqual([]);
  });

  it("the V1 test copy's own creatures, food and crops have no wild errors", () => {
    // The copy renames the fixture's animals, so the fixture's taming stages (under quests) no longer match.
    const errors = staticCheck(wild()).issues.filter((i) => i.severity === "error" && !i.path.startsWith("quests"));
    expect(codes(errors), describeIssues(errors)).toEqual([]);
  });

  it("dangling refs: regions, drops, food, gives", () => {
    const { issues } = staticCheck(wild((s) => {
      creature(s, "red_deer").regions = ["nowhere"];
      creature(s, "red_deer").drops[0]!.item = "ghost_meat";
      creature(s, "goat").food = "ghost_grass";
      creature(s, "goat").gives = "ghost_milk";
    }));
    const paths = codes(issues).filter((i) => i.code === "wild.ref").map((i) => i.path);
    expect(paths).toEqual(expect.arrayContaining(["creatures[0].regions[0]", "creatures[0].drops[0].item", "creatures[1].food", "creatures[1].gives"]));
    for (const i of codes(issues)) expect(i.hint).toBeTruthy();
  });

  it("a steed must name a mount vehicle", () => {
    const none = staticCheck(wild((s) => (creature(s, "wild_pony").vehicle = "")));
    expect(codes(none.issues).some((i) => i.code === "wild.ref" && i.path === "creatures[3].vehicle")).toBe(true);
    const car = staticCheck(wild((s) => (s.vehicles![0]!.kind = "car")));
    expect(codes(car.issues).some((i) => i.code === "wild.ref" && /not a mount/.test(i.message))).toBe(true);
  });

  it("a seed must name a crop block", () => {
    const { issues } = staticCheck(wild((s) => (s.items.find((i) => i.id === "wheat_seeds")!.ref = "oak_tree")));
    expect(codes(issues).some((i) => i.code === "wild.ref" && /not a crop/.test(i.message))).toBe(true);
  });

  it("food a tame objective asks for must be obtainable", () => {
    const { issues } = staticCheck(wild((s) => {
      s.items.push({ id: "moon_cake", name: "Moon Cake", kind: "food", look: { tags: "cake" }, desc: "", ref: "", n: 2 } as never);
      creature(s, "fox").food = "moon_cake";
      s.quests.push(Quest.parse({ id: "q_pet", title: "A Friend", desc: "Tame the fox pup.", stages: [{ text: "Tame a Fox Pup", objective: { type: "tame", ref: "fox", n: 1 } }] }));
    }));
    expect(codes(issues).some((i) => i.code === "wild.food" && /moon_cake/.test(i.message)), describeIssues(issues)).toBe(true);
  });

  it("a tame objective needs a tamable creature", () => {
    const { issues } = staticCheck(wild((s) => {
      s.quests.push(Quest.parse({ id: "q_pet", title: "A Friend", desc: "Tame a deer.", stages: [{ text: "Tame a Red Deer", objective: { type: "tame", ref: "red_deer", n: 1 } }] }));
    }));
    expect(codes(issues).some((i) => i.code === "wild.ref" && i.path.endsWith("objective.ref"))).toBe(true);
  });

  it("hunger needs an obtainable food", () => {
    const { issues } = staticCheck(wild((s) => {
      s.items = s.items.filter((i) => i.kind !== "food" || i.id === "berries");
      s.creatures = [];
      s.recipes = s.recipes!.filter((r) => r.id !== "r_roast");
      s.blocks = s.blocks!.filter((b) => b.kind !== "crop");
      s.items = s.items.filter((i) => i.kind !== "seed");
    }));
    expect(codes(issues).some((i) => i.code === "wild.food" && i.path === "open.needs.hunger"), describeIssues(issues)).toBe(true);
  });

  it("a rod with no fish, fish with no rod and a tamable animal with no food are warned about", () => {
    const noFish = staticCheck(wild((s) => (s.creatures = s.creatures!.filter((c) => c.kind !== "fish"))));
    expect(codes(noFish.issues).some((i) => i.code === "wild.unused" && /no fish/.test(i.message))).toBe(true);
    const noRod = staticCheck(wild((s) => (s.items = s.items.filter((i) => i.id !== "fishing_rod"))));
    expect(codes(noRod.issues).some((i) => i.code === "wild.unused" && /no fishing rod/.test(i.message))).toBe(true);
    const noFood = staticCheck(wild((s) => (creature(s, "fox").food = "")));
    expect(codes(noFood.issues).some((i) => i.code === "wild.unused" && i.path === "creatures[2].food")).toBe(true);
  });

  it("a cooking recipe whose input only an animal gives is not flagged as unsourced", () => {
    const { issues } = staticCheck(wild((s) => {
      s.recipes!.push(Recipe.parse({ id: "r_hide_bag", item: "plank", inputs: [{ item: "hide", n: 2 }] }));
    }));
    expect(issues.filter((i) => i.code === "open.recipe_input"), describeIssues(issues)).toEqual([]);
  });

  it("the solver proves a tame stage when the food can be had", () => {
    const s = wild((sp) => {
      sp.quests.push(Quest.parse({
        id: "q_goat", title: "A Goat", desc: "Tame a goat.", stages: [{ text: "Tame a Ridge Goat", objective: { type: "tame", ref: "goat", n: 1 } }],
        mission: { kind: "side", giver: "bramble" },
      }));
    });
    const { issues } = staticCheck(s);
    const bad = issues.filter((i) => i.severity === "error" && /q_goat/.test(`${i.path} ${i.message}`));
    expect(bad, describeIssues(bad)).toEqual([]);
  });
});

describe("a tame stage that names no animal (#115)", () => {
  it("is warned about as wild.tame_any; naming the animal clears it", () => {
    const stage = (ref: string) => staticCheck(wild((s) => {
      s.quests.push(Quest.parse({ id: "q_pet", title: "A Friend", desc: "Tame an animal.", stages: [{ text: "Tame an animal", objective: { type: "tame", ref, n: 1 } }] }));
    })).issues.filter((i) => i.code === "wild.tame_any");
    expect(stage("").length).toBe(1);
    expect(stage("fox")).toEqual([]);
  });
});
