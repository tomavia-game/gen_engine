import { afterEach, describe, expect, it } from "vitest";
import { ACTIONS, CONDITIONS, parseSpec, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { compile, OPEN_CAPS, type Authoring } from "./compile";
import { decompile } from "./decompile";
import { fakeActs, fakeStory } from "../testing/fake";
import { missionsSchema } from "../authoring/open";
import { storySchema, type StoryOut } from "../authoring/story";
import { narrativeSchema } from "../authoring/schemas";
import { schemaSize } from "../schema/builder";
import { runVerify } from "../adapters/verify";

const CITY = OPEN_FIXTURES.open_saltmarrow!;

/**
 * The fake story bible the fake model layer writes for a game that has none yet (three acts
 * "Act 1..3", two endings, one waiting on a flag nothing sets). The reference game carries its
 * own story now, which fakeStory would hand back as written, so the bible is made from a copy
 * without it.
 */
function fakeBible(spec: GameSpec): StoryOut {
  const s = structuredClone(spec);
  delete s.open!.story;
  return fakeStory(s);
}

/** The fixture as authored with a story bible: missions carry their acts, a choice in the narrative sets a flag. */
function authoring(spec: GameSpec, story: StoryOut = fakeBible(spec), edit?: (a: Authoring) => void): Authoring {
  const d = decompile(spec);
  const acts = fakeActs(spec);
  const a: Authoring = {
    seed: 1, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables,
    open: { ...d.open!, missions: { missions: d.open!.missions!.missions.map((m) => ({ ...m, act: acts.get(m.id) })) }, story },
  };
  edit?.(a);
  return a;
}

/** Turn a disabled vocabulary id on for one test (the sim packages enable them as they land). */
function enable(table: Record<string, { enabled?: boolean }>, id: string) {
  const e = table[id]!;
  const was = e.enabled;
  e.enabled = true;
  restore.push(() => (e.enabled = was));
}
/** The simulation plays these now; a test of the "not yet" path switches one off for its duration. */
function disable(table: Record<string, { enabled?: boolean }>, id: string) {
  const e = table[id]!;
  const was = e.enabled;
  e.enabled = false;
  restore.push(() => (e.enabled = was));
}
const restore: (() => void)[] = [];
afterEach(() => {
  while (restore.length) restore.pop()!();
});

describe("the story of an open world (P1)", () => {
  it("keeps the new authoring schemas under the strict-decoding limit", () => {
    expect(schemaSize(storySchema().json)).toBeLessThanOrEqual(50);
    expect(schemaSize(missionsSchema({ act: 2, acts: 3 }).json)).toBeLessThanOrEqual(50);
    expect(schemaSize(narrativeSchema(true).json)).toBeLessThanOrEqual(55);
    // Ordinary games' narrative schema is unchanged: no barks.
    expect(narrativeSchema().json.properties).not.toHaveProperty("barks");
  });

  it("compiles acts, missions' acts, endings and the rival", () => {
    const { spec, repairs } = compile(authoring(CITY));
    const story = spec.open!.story!;
    expect(story.acts).toHaveLength(3);
    expect(story.acts[0]!.intro).toBe("You start out at home.");
    // The fake bible's rival is the game's last character, named as the bible writes it.
    expect(fakeBible(CITY).rival.name).toBe("Vesper Kade");
    expect(story.rival).toBe("vesper_kade");
    // The ending waiting on a flag nothing sets is dropped; the plain one stays and always applies.
    expect(story.endings.map((e) => e.title)).toEqual(["The End"]);
    expect(story.endings[0]!.if).toEqual([]);
    expect(repairs.some((r) => /chose_walk_away, which nothing sets/.test(r))).toBe(true);
    const acts = spec.quests.filter((q) => q.mission).map((q) => [q.id, q.mission!.act]);
    expect(Object.fromEntries(acts)).toMatchObject({ m1_wheels: 1, m2_hot_cargo: 1, m3_runner: 2, m5_relays: 3, m6_finale: 3, a_harbor_sprint: 1, a_turf: 1 });
    expect(() => parseSpec(spec)).not.toThrow();
  });

  it("orders endings: conditional ones on set flags first, one that always applies last", () => {
    const { spec } = compile(authoring(CITY, fakeBible(CITY), (a) => {
      const nodes = a.narrative!.dialogues![0]!.nodes;
      nodes[0]!.choices = [
        { text: "Spare him. He walks free.", next: "end", if: [], do: [{ do: "set_flag", ref: "chose_spare", n: 0, at: "", text: "" }] },
        { text: "Turn him in.", next: "end", if: [], do: [] },
      ];
      a.open!.story!.endings = [
        { id: "", title: "Free", text: "You let the courier go and the docks owe you.", flag: "", set: true },
        { id: "spared", title: "Mercy", text: "Captain Marrow walks free and remembers it.", flag: "chose_spare", set: true },
      ];
    }));
    const endings = spec.open!.story!.endings;
    expect(endings.map((e) => e.title)).toEqual(["Mercy", "Free"]);
    // The bible's id is kept (set_ending names it); without one, the id comes from the title.
    expect(endings.map((e) => e.id)).toEqual(["spared", "free"]);
    expect(endings[0]!.if).toEqual([{ test: "flag", ref: "chose_spare", op: "is", n: 0 }]);
    expect(endings[1]!.if).toEqual([]);
  });

  it("keeps a later act's mission from coming before an earlier one in the chain", () => {
    const { spec, repairs } = compile(authoring(CITY, fakeBible(CITY), (a) => {
      const m = a.open!.missions!.missions.find((x) => x.id === "m4_witness")!;
      m.act = 1;
    }));
    expect(spec.quests.find((q) => q.id === "m4_witness")!.mission!.act).toBe(2);
    expect(repairs.some((r) => /m4_witness: act 1 came after act 2/.test(r))).toBe(true);
  });

  it("builds barks: conditional lines first, the greeting last, conditions only on what exists", () => {
    const { spec } = compile(authoring(CITY, fakeBible(CITY), (a) => {
      a.narrative!.barks = [
        { npc: "rook_tamsin", text: "Hey, kid. Garage is open.", when: "always", ref: "" },
        { npc: "rook_tamsin", text: "That van ran sweet, Juno.", when: "quest_done", ref: "m1_wheels" },
        { npc: "rook_tamsin", text: "Heard you spared him.", when: "flag", ref: "chose_nothing_sets_this" },
        { npc: "rook_tamsin", text: "Hey again.", when: "always", ref: "" },
        { npc: "nobody_at_all", text: "Who am I?", when: "always", ref: "" },
      ];
    }));
    const rook = spec.npcs.find((n) => n.id === "rook_tamsin")!;
    expect(rook.barks).toEqual([
      { if: [{ test: "quest", ref: "m1_wheels", op: "done", n: 0 }], text: "That van ran sweet, Juno." },
      { if: [], text: "Hey, kid. Garage is open." },
    ]);
    expect(spec.npcs.filter((n) => n.barks).map((n) => n.id)).toEqual(["rook_tamsin"]);
    // Barks round-trip through decompile.
    expect(decompile(spec).narrative.barks).toHaveLength(2);
  });

  it("compiles calls and set_ending only once the simulation enables them", () => {
    const withCall = (a: Authoring) => {
      const st = a.open!.missions!.missions.find((m) => m.id === "m2_hot_cargo")!.stages[0]!;
      st.call = { from: "rook_tamsin", text: "Cops are on the bridge. Take the back way." };
      a.narrative!.dialogues![0]!.nodes[0]!.do = [{ do: "set_ending", ref: "The End", n: 0, at: "", text: "" }];
    };
    disable(ACTIONS, "call");
    disable(ACTIONS, "set_ending");
    const off = compile(authoring(CITY, fakeBible(CITY), withCall)).spec;
    // Calls when a stage begins and when a mission is done (the reference game has both).
    const calls = (s: GameSpec) => s.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((st) => st.begin ?? [])].filter((a) => a.do === "call"));
    expect(calls(off)).toEqual([]);
    enable(ACTIONS, "call");
    enable(ACTIONS, "set_ending");
    const on = compile(authoring(CITY, fakeBible(CITY), withCall)).spec;
    const m2 = on.quests.find((q) => q.id === "m2_hot_cargo")!;
    expect((m2.stages[0]!.begin ?? []).filter((a) => a.do === "call")).toEqual([{ do: "call", ref: "rook_tamsin", n: 0, at: "", text: "Cops are on the bridge. Take the back way." }]);
    // Every other call the reference game makes comes back too, the mission-done calls among them.
    const fixtureCalls = CITY.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((st) => st.begin ?? [])].filter((a) => a.do === "call"));
    const replaced = (CITY.quests.find((q) => q.id === "m2_hot_cargo")!.stages[0]!.begin ?? []).filter((a) => a.do === "call").length;
    expect(calls(on)).toHaveLength(fixtureCalls.length - replaced + 1);
    expect(on.quests.find((q) => q.id === "m1_wheels")!.rewards.some((a) => a.do === "call" && a.ref === "rook_tamsin")).toBe(true);
    // The call rides along: the stage keeps its world actions (the stolen truck still spawns).
    const st = on.quests.find((q) => q.id === "m2_hot_cargo")!.stages[0]!;
    expect((st.begin ?? []).filter((a) => a.do !== "call").length).toBeGreaterThan(0);
    expect(on.dialogues[0]!.nodes[0]!.do).toContainEqual({ do: "set_ending", ref: "the_end", n: 0, at: "", text: "" });
    expect(() => parseSpec(on)).not.toThrow();
    // The missions schema asks for calls only when the sim plays them.
    const stage = (missionsSchema().json.properties!.missions!.items!.properties!.stages!.items!.properties!);
    expect(stage).toHaveProperty("call");
    // And a call when the mission is done.
    expect(missionsSchema().json.properties!.missions!.items!.properties!).toHaveProperty("call");
  });

  it("compiles the act condition once enabled", () => {
    enable(CONDITIONS, "act");
    const { spec } = compile(authoring(CITY, fakeBible(CITY), (a) => {
      a.narrative!.dialogues![0]!.starts = [{ node: a.narrative!.dialogues![0]!.nodes[0]!.id, if: [{ test: "act", ref: "", op: "ge", n: 9 }] }, ...a.narrative!.dialogues![0]!.starts];
    }));
    expect(spec.dialogues[0]!.starts[0]!.if).toEqual([{ test: "act", ref: "", op: "ge", n: 5 }]);
  });

  it("gives a needed tree its axe, and breaks the cycle when the axe needs the tree's wood (a real run)", async () => {
    const vale = structuredClone(OPEN_FIXTURES.open_sundered_vale!);
    vale.items = vale.items.filter((i) => i.ref !== "axe");
    vale.recipes = vale.recipes!.filter((r) => !/axe/.test(r.item));
    for (const b of vale.blocks!) if (b.kind === "tree") b.tier = 1;
    // The model also wrote a recipe for the log (from planks), as in the run that found this.
    vale.recipes!.push({ id: "r_log", item: "oak_log", n: 1, inputs: [{ item: "plank", n: 2 }], station: "workbench", known: true });
    const d = decompile(vale);
    const { spec, repairs } = compile({ seed: 1, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open });
    const axe = spec.items.find((i) => i.kind === "tool" && i.ref === "axe")!;
    expect(axe.n).toBe(1);
    expect(repairs.some((r) => /needs a axe of tier 1; added the Wooden Axe/.test(r))).toBe(true);
    const { report } = await runVerify(spec, { staticOnly: true });
    expect(report.issues.filter((i) => i.severity === "error").map((i) => i.code)).toEqual([]);
  });

  it("raises the open-world caps: more quests, dialogues, people and conditional openings", () => {
    const { spec } = compile(authoring(CITY, fakeBible(CITY), (a) => {
      const ms = a.open!.missions!.missions;
      const side = ms.find((m) => m.kind === "side")!;
      for (let i = 0; i < 20; i++) ms.push({ ...side, id: `extra_${i}`, title: `Extra Job ${i}` });
      const npcs = a.skeleton!.npcs!;
      for (let i = 0; i < 14; i++) npcs.push({ ...npcs[0]!, id: `extra_npc_${i}`, name: `Extra Person ${i}`, shop: [] });
      const d = a.narrative!.dialogues![0]!;
      d.starts = [...Array.from({ length: OPEN_CAPS.starts + 2 }, (_, i) => ({ node: d.nodes[0]!.id, if: [{ test: "flag" as const, ref: `f${i}`, op: "is" as const, n: 0 }] })), ...d.starts];
      for (let i = 0; i < 8; i++) d.nodes[0]!.do.push({ do: "set_flag", ref: `f${i}`, n: 0, at: "", text: "" });
    }));
    expect(spec.quests.length).toBe(OPEN_CAPS.quests);
    expect(spec.npcs.length).toBe(OPEN_CAPS.npcs);
    expect(spec.dialogues[0]!.starts.filter((s) => s.if.length).length).toBe(OPEN_CAPS.starts);
  });
});
