import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ARSENAL } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { runStatic, staticCheck } from "../static";
import { buildModel } from "../solver/model";
import { search } from "../solver/search";
import { describeIssues, errors } from "../testkit";
import { enableOpenVocab, openFixture, type OpenFixtureName } from "./testkit";
import { missionPlan, supplyEstimate, type OpenNotes } from "./index";

/** Warnings the open fixtures produce (the city fixture's bat is sold at the armory since S3). */
const KNOWN_WARNINGS: Record<OpenFixtureName, string[]> = {
  open_saltmarrow: [],
  open_sundered_vale: [],
};
const NAMES = Object.keys(KNOWN_WARNINGS) as OpenFixtureName[];

describe("open fixtures with the open vocabulary enabled", () => {
  let restore: () => void;
  beforeAll(() => { restore = enableOpenVocab(); });
  afterAll(() => restore());

  for (const name of NAMES) {
    it(`${name} has no errors, needs no fixes and has only its known warnings`, () => {
      const { spec, issues } = staticCheck(OPEN_FIXTURES[name]!);
      expect(errors(issues), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.fixed), describeIssues(issues)).toEqual([]);
      expect(issues.map((i) => `${i.code} ${i.path}`).sort(), describeIssues(issues)).toEqual([...KNOWN_WARNINGS[name]].sort());
      expect(spec).toEqual(OPEN_FIXTURES[name]);
    });

    it(`${name}: the search is complete, winnable and fast`, () => {
      search(buildModel(OPEN_FIXTURES[name]!)); // warm the JIT
      const runs = [0, 1, 2].map(() => search(buildModel(OPEN_FIXTURES[name]!)));
      const r = runs[0]!;
      expect(r.complete).toBe(true);
      expect(r.winning.some((i) => r.nodes[i]!.s.won === 1)).toBe(true);
      // Tens of milliseconds warm; loose so a busy machine does not flake.
      expect(Math.min(...runs.map((x) => x.ms))).toBeLessThan(800);
    });
  }

  it("the city plan takes the six story missions in order, with the state each starts from", () => {
    const plan = missionPlan(openFixture("open_saltmarrow"));
    expect(plan.won && plan.paced && plan.complete).toBe(true);
    const story = plan.missions.filter((m) => m.kind === "story" || m.kind === "finale");
    expect(story.map((m) => m.quest)).toEqual(["m1_wheels", "m2_hot_cargo", "m3_runner", "m4_witness", "m5_relays", "m6_finale"]);
    const [m1, m2, , , m5, m6] = story;
    expect(m1!.questsDone).toEqual([]);
    expect(m1!.vehicles).toEqual(["scooter"]);
    expect(m1!.abilities).toContain("hotwire");
    expect(m1!.district).toBe("old_quarter");
    // m1 rewards a pistol and pays tier 1 on top of the 40 chits held at the start.
    expect(m2!.items.pistol_item).toBe(1);
    expect(m2!.money).toBe(40 + 50);
    expect(m5!.district).toBe("harbor_row");
    expect(m5!.flags).toContain("bridge_down");
    expect(m6!.questsDone).toHaveLength(5);
    expect(m6!.injection.quests).toMatchObject({ m5_relays: -1, m1_wheels: -1 });
    expect(m6!.injection.items).toMatchObject({ chits: m6!.money, pistol_item: 1 });
    expect(m6!.injection.hour).toBe(10);
    // The rounds m1 paid are in the player's pocket (two ammo items of ARSENAL.pickup[2] rounds), and the
    // two start firebombs count as rounds; the injected pistol joins the wheel in the sim.
    const m3 = plan.missions.find((m) => m.quest === "m3_runner")!;
    expect(m3.injection.items).toMatchObject({ pistol_item: 1, pistol_ammo: 2 * ARSENAL.pickup[1]!, firebombs: 2 });
  });

  it("the survival plan climbs the tool ladder one mission at a time", () => {
    const plan = missionPlan(openFixture("open_sundered_vale"));
    expect(plan.won && plan.paced).toBe(true);
    const at = Object.fromEntries(plan.missions.map((m) => [m.quest, m]));
    expect(plan.missions.filter((m) => m.kind !== "side").map((m) => m.quest))
      .toEqual(["q1_first_light", "q2_shelter", "q3_stone", "q4_iron", "q5_sunkey", "q6_hollow_king"]);
    expect(at.q1_first_light!.tools).toEqual({});
    expect(at.q2_shelter!.tools).toEqual({ pick: 1 });
    expect(at.q3_stone!.items.torch_item).toBe(4); // q2's reward
    expect(at.q4_iron!.tools).toEqual({ pick: 2 });
    expect(at.q4_iron!.regions).not.toContain("ashfields");
    expect(at.q5_sunkey!.tools).toEqual({ pick: 3 });
    expect(at.q5_sunkey!.renewable).toContain("iron_ingot");
    // Tools and stations made so far are injected once each; other renewables are listed.
    expect(at.q5_sunkey!.injection.items).toMatchObject({ iron_pick: 1, anvil_item: 1, furnace_item: 1, workbench_item: 1 });
    expect(at.q5_sunkey!.injection.items!.iron_ore).toBeUndefined();
    // Keys crafted from mined materials are carried; seals into districts reached are broken.
    expect(at.q6_hollow_king!.injection.items!.sunkey).toBe(1);
    expect(at.q4_iron!.injection.seals).toEqual(["delve_seal"]);
    expect(at.q6_hollow_king!.injection.seals).toEqual(["ash_seal", "delve_seal"]);
    expect(at.q2_shelter!.injection.seals).toBeUndefined();
  });

  it("publishes the plan for later stages", () => {
    const ctx = runStatic(OPEN_FIXTURES.open_saltmarrow!);
    const notes = ctx.notes.get("open") as OpenNotes;
    expect(notes.plan.missions.length).toBeGreaterThanOrEqual(6);
  });

  it("the survival supply estimate covers every gathered material three times over", () => {
    const rows = supplyEstimate(openFixture("open_sundered_vale"));
    expect(rows.map((r) => r.item)).toEqual(["coal", "fiber", "iron_ore", "oak_log", "stone", "sunstone"]);
    for (const r of rows) {
      expect(r.short, `${r.item}: ${r.supply} for ${r.demand}`).toBe(false);
      expect(r.demand).toBeGreaterThan(0);
    }
    // Demand follows recipes down to raw materials: the anvil (4 ingots), iron pick (2), Sunkey (2) and 8 smelted ingots.
    expect(rows.find((r) => r.item === "iron_ore")!.demand).toBeGreaterThanOrEqual(16);
    expect(supplyEstimate(openFixture("open_saltmarrow"))).toEqual([]);
  });
});

describe("open fixtures as the contracts ship them (open vocabulary disabled)", () => {
  it("the survival fixture's only errors are the disabled vocabulary", () => {
    const { issues } = staticCheck(OPEN_FIXTURES.open_sundered_vale!);
    expect(errors(issues).filter((i) => i.code !== "vocab.disabled"), describeIssues(issues)).toEqual([]);
  });

  it("the city fixture is stuck only because hotwire is disabled, and says so", () => {
    const { issues } = staticCheck(OPEN_FIXTURES.open_saltmarrow!);
    const steal = issues.find((i) => i.code === "open.stage_invalid" && i.path === "quests[0].stages[0].objective.ref");
    expect(steal?.message).toMatch(/hotwire/);
  });
});
