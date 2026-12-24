import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { evaluateItem } from "./checklist";
import { askedTotal, copiesAsked, itemsNamed, nameForms, quotedCountHits, repeatedCrafts, storyOrder, strayItems, unkeptAbilities, unkeptConditions, unkeptPromiseHits } from "./promises";
import { createStaticCheck } from "./static";
import { fixture, fogboundExcerpt } from "./testkit";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const vale = (): GameSpec => parseSpec(OPEN_FIXTURES.open_sundered_vale!);
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

describe("promises the final game keeps", () => {
  it("every reference game keeps every promise its text makes", () => {
    for (const s of [fixture("side_emberwake"), fixture("top_lanternfox"), city(), vale()]) {
      expect(unkeptPromiseHits(s)).toEqual([]);
      expect(unkeptConditions(s)).toEqual([]);
      expect(strayItems(s)).toEqual([]);
      expect(repeatedCrafts(s)).toEqual([]);
    }
  });

  it("an ability whose item is never placed is not available, and text promising it is found (#3)", () => {
    const s = fixture("side_emberwake");
    s.meta.tagline = "Earn the air dash with the Ember Boots and relight the beacon.";
    s.regions[0]!.beats = s.regions[0]!.beats.filter((b) => !(b.beat === "treasure" && b.ref === "ember_boots"));
    expect(unkeptAbilities(s)).toEqual(["dash"]);
    expect(evaluateItem(s, { id: "c_dash", text: "", check: "has_ability", ref: "dash", n: 0 }).pass).toBe(false);
    const hits = unkeptPromiseHits(s);
    expect(hits.find((h) => h.path === "meta.tagline")?.names.sort()).toEqual(["Ember Boots", "dash"]);
    // The boots' own description is read only by whoever holds them.
    expect(hits.some((h) => /^items\[\d+\]\.desc$/.test(h.path) && s.items[Number(/\d+/.exec(h.path)![0])]!.id === "ember_boots")).toBe(false);
    const issues = createStaticCheck()(s).issues.filter((i) => i.code === "text.promise_unkept");
    expect(issues.some((i) => i.path === "meta.tagline" && i.severity === "warn")).toBe(true);
  });

  it("stealth and time limits in mission text need the stage to keep them (#21)", () => {
    const s = city();
    const file = quest(s, "m3c_file");
    expect(unkeptConditions(s)).toEqual([]);
    file.stages[1]!.fail = [];
    const hits = unkeptConditions(s).filter((h) => h.what === "stealth");
    expect(hits.map((h) => h.stage).sort()).toEqual([-1, 1]);
    const w = quest(s, "m4_witness");
    w.stages[1]!.text = "Lead Ines to Gull Hall without being seen";
    expect(unkeptConditions(s).some((h) => h.quest === s.quests.indexOf(w) && h.stage === 1)).toBe(true);
    // A taught skill is not a condition ("Rook teaches you to sneak").
    w.desc = "Rook teaches you to sneak past the Watch.";
    expect(unkeptConditions(s).some((h) => h.quest === s.quests.indexOf(w) && h.stage === -1)).toBe(false);
    w.stages[1]!.text = "Get Ines to Gull Hall before time runs out";
    expect(unkeptConditions(s).some((h) => h.quest === s.quests.indexOf(w) && h.what === "timer")).toBe(true);
    w.stages[1]!.timer = 2;
    expect(unkeptConditions(s).some((h) => h.quest === s.quests.indexOf(w) && h.what === "timer")).toBe(false);
  });

  it("a catch the stage puts on the ground is not fishing (#26)", () => {
    const s = vale();
    const q = quest(s, "q2b_hearth");
    q.stages.unshift({ text: "Catch 2 Raw Trout at the river", objective: { type: "collect", ref: "raw_trout", to: "", n: 2 }, then: [] });
    expect(unkeptConditions(s)).toEqual([]);
    q.stages[0]!.begin = [{ do: "spawn_item", ref: "raw_trout", n: 2, at: "fennicks_clearing", text: "" }];
    expect(unkeptConditions(s).map((h) => [h.stage, h.what])).toEqual([[0, "fishing"]]);
  });

  it("a mission's text names only what its stages ask for, and a one-off tool is made once (#25)", () => {
    const s = vale();
    const q1 = quest(s, "q1_first_light");
    q1.stages[4]!.objective.ref = "stone_pick";
    const stray = strayItems(s);
    expect(stray.map((h) => [h.path, h.items])).toEqual([
      ["quests[0].desc", ["wood_pick"]],
      ["quests[0].stages[4].text", ["wood_pick"]],
    ]);
    const rep = repeatedCrafts(s);
    expect(rep).toEqual([{ quest: s.quests.indexOf(quest(s, "q3_stone")), stage: 1, item: "stone_pick", first: "q1_first_light" }]);
    const issues = createStaticCheck()(s).issues;
    expect(issues.filter((i) => i.code === "open.craft_repeated").map((i) => i.severity)).toEqual(["warn"]);
    expect(issues.filter((i) => i.code === "text.stray_item").length).toBe(2);
  });

  it("Fogbound Isle (#25): the description's Wooden Pick is no stage's ref, and the Stone Pick is asked twice", () => {
    const s = fogboundExcerpt();
    const qi = (id: string) => s.quests.findIndex((q) => q.id === id);
    // "Wooden Pick" in text names the item called "Wood Pick".
    expect(nameForms("Wood Pick")).toContain("Wooden Pick");
    expect(itemsNamed(s, "craft a workbench and a Wooden Pick").map((i) => i.id)).toEqual(["wood_pick"]);
    // Text check: an item a mission's description names is the ref of one of its stages.
    expect(strayItems(s).filter((h) => h.stage === -1).map((h) => [h.quest, h.items])).toEqual([[qi("a_pick_of_driftwood"), ["wood_pick"]]]);
    // Static check: one-off craft targets are unique across the story missions.
    expect(repeatedCrafts(s)).toEqual([{ quest: qi("stone_from_fernwood"), stage: 3, item: "stone_pick", first: "a_pick_of_driftwood" }]);
    const issues = createStaticCheck()(s).issues;
    expect(issues.some((i) => i.code === "open.craft_repeated" && i.path === `quests[${qi("stone_from_fernwood")}].stages[3].objective`)).toBe(true);
    expect(issues.some((i) => i.code === "text.stray_item" && i.path === `quests[${qi("a_pick_of_driftwood")}].desc`)).toBe(true);
  });

  it("repeated crafts are read in story order, not list order", () => {
    const s = vale();
    expect(storyOrder(s).map((i) => s.quests[i]!.id)).toEqual(s.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.id));
    // The stone mission listed first still comes after the first pick in the story.
    const q1 = quest(s, "q1_first_light");
    q1.stages[4]!.objective.ref = "stone_pick";
    const q3 = quest(s, "q3_stone");
    s.quests = [q3, ...s.quests.filter((q) => q !== q3)];
    expect(repeatedCrafts(s)).toEqual([{ quest: 0, stage: 1, item: "stone_pick", first: "q1_first_light" }]);
  });
});

describe("counts quoted in text (#20)", () => {
  it("the reference games quote no count their objectives do not ask", () => {
    for (const [name, raw] of Object.entries(FIXTURES)) expect(quotedCountHits(parseSpec(raw)), name).toEqual([]);
  });

  it("reads stage lines, the goal, the endings, the title texts and an item's own text (#302)", () => {
    const s = fixture("side_emberwake");
    const shard = s.items.findIndex((i) => i.id === "ember_shard");
    const other = s.items.findIndex((i) => i.id !== "ember_shard");
    const qi = s.quests.findIndex((q) => q.stages.some((st) => st.objective.ref === "ember_shard"));
    const si = s.quests[qi]!.stages.findIndex((st) => st.objective.ref === "ember_shard");
    s.quests[qi]!.stages[si]!.text = "Collect 7 Ember Shards";
    s.items[shard]!.desc = "Find all 7 to light the beacon. All 3 doors stay shut.";
    s.items[other]!.desc = "Made from 2 Ember Shards.";
    s.meta.tagline = s.meta.synopsis = s.text.goal = s.win.text = s.lose.text = "Find 7 Ember Shards.";
    expect(quotedCountHits(s).map((h) => `${h.path} ${h.said} ${h.asked}`).sort()).toEqual([
      `items[${shard}].desc 7 5`, "lose.text 7 5", "meta.synopsis 7 5", "meta.tagline 7 5", `quests[${qi}].stages[${si}].text 7 5`, "text.goal 7 5", "win.text 7 5",
    ].sort());
  });

  it("finds a wrong count of an item or a foe, and leaves prices, money and two-size counts alone", () => {
    const s = fixture("side_emberwake");
    s.dialogues[0]!.nodes[0]!.text = "Bring me 7 Ember Shards. Then defeat 2 Frost Mites. It costs 40 coins.";
    const hits = quotedCountHits(s);
    expect(hits.map((h) => [h.name, h.said, h.asked])).toEqual([["Ember Shard", 7, 5]]);
    // Asked in two sizes: no single count to hold the text to.
    s.quests.push({ ...s.quests.find((q) => q.id === "old_flames")!, id: "more_flames", stages: [{ text: "Gather ember shards", objective: { type: "collect", ref: "ember_shard", n: 9, to: "" }, then: [] } as never] });
    expect(quotedCountHits(s).filter((h) => h.path.startsWith("dialogues"))).toEqual([]);
  });

  it("counts the stages of a quest together, and lets a line quote the total, its own stage or what is left (#302)", () => {
    const s = fixture("side_emberwake");
    const stage = (type: string, n: number) => ({ text: "", objective: { type, ref: "ember_shard", to: type === "deliver" ? s.npcs[0]!.id : "", n }, then: [] }) as never;
    const only = (...stages: never[]) => { s.quests = [{ ...s.quests[0]!, desc: "", stages }]; };
    const found = (line: string) => { s.dialogues[0]!.nodes[0]!.text = line; return quotedCountHits(s).filter((h) => h.path === "dialogues[0].nodes[0].text").map((h) => [h.said, h.asked]); };
    only(...Array.from({ length: 5 }, () => stage("deliver", 1)));
    expect([askedTotal(s, "ember_shard"), copiesAsked(s, "ember_shard")]).toEqual([5, 5]);
    expect(["Bring 5 Ember Shards.", "Bring 1 Ember Shard.", "Only 3 Ember Shards left."].flatMap(found)).toEqual([]);
    expect(["Bring 7 Ember Shards.", "Bring 1 Ember Shards."].flatMap(found)).toEqual([[7, 5], [1, 5]]);
    only(stage("collect", 3), stage("deliver", 3));
    expect(askedTotal(s, "ember_shard")).toBe(3);
    expect(found("Bring 6 Ember Shards.")).toEqual([[6, 3]]);
    only(stage("deliver", 2), stage("deliver", 3));
    s.quests[0]!.stages[0]!.text = "Bring 4 Ember Shards";
    s.quests[0]!.stages[1]!.text = "Bring the last 3 Ember Shards";
    expect(quotedCountHits(s).filter((h) => h.path.startsWith("quests")).map((h) => [h.said, h.asked])).toEqual([[4, 2]]);
    s.quests.push({ ...structuredClone(s.quests[0]!), id: "again", stages: [stage("deliver", 4)] });
    expect(askedTotal(s, "ember_shard")).toBeNull();
    expect(found("Bring 9 Ember Shards.")).toEqual([]);
    expect(found("Bring 8 Ember Shards.")).toEqual([]);
  });
});

